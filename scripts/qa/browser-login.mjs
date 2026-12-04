// Logs a QA persona into an agent-browser session without exposing the password to the caller.
// Usage: node scripts/qa/browser-login.mjs <email@qa.test> <session> [origin]
// admin@qa.test also answers the admin challenge (QA_ADMIN_ANSWER) and unlocks the sensitive area (QA_ADMIN_SENSITIVE).
import { spawnSync } from 'node:child_process';
import { loadEnv, QA_DOMAIN } from './lib.mjs';
import { ADMIN } from './fixtures.mjs';

const [email, session, origin = 'http://127.0.0.1:3001'] = process.argv.slice(2);
if (!email?.endsWith(QA_DOMAIN) || !session) { console.error('Uso: node scripts/qa/browser-login.mjs <email@qa.test> <sessão> [origem]'); process.exit(2); }
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) { console.error('Somente servidor local.'); process.exit(2); }
const env = loadEnv(['.env.qa']);
const password = env.QA_PASSWORD;
if (!password) { console.error('QA_PASSWORD ausente em .env.qa. Rode node scripts/qa/seed.mjs.'); process.exit(1); }
const admin = email === ADMIN.email;
if (admin && (!env.QA_ADMIN_ANSWER || !env.QA_ADMIN_SENSITIVE)) { console.error('QA_ADMIN_ANSWER ou QA_ADMIN_SENSITIVE ausente em .env.qa.'); process.exit(1); }

const browser = (...args) => { const run = spawnSync('agent-browser', ['--session', session, ...args], { encoding: 'utf8' }); if (run.status !== 0) throw new Error(`agent-browser ${args[0]} falhou`); return run.stdout.trim(); };
const fail = message => { console.error(message); process.exit(1); };
// Forms hydrate after load and can clear early input: fill, confirm every value, retry.
function fillForm(fields) {
  for (let attempt = 1; ; attempt++) {
    browser('wait', String(1000 * attempt));
    for (const [selector, value] of fields) browser('fill', selector, value);
    if (fields.every(([selector, value]) => browser('get', 'value', selector).length === value.length)) break;
    if (attempt === 3) fail('Formulário não manteve os valores após 3 tentativas.');
  }
  browser('press', 'Enter');
  browser('wait', '3000');
  return browser('get', 'url').trim();
}

if (!admin) {
  browser('open', `${origin}/entrar`);
  browser('wait', '#login-email');
  const url = fillForm([['#login-email', email], ['#login-password', password]]);
  if (url.includes('/entrar')) fail(`Falha no login de ${email} (continua em /entrar).`);
  console.log(`Sessão ${session} autenticada como ${email}: ${url}`);
} else {
  const base = `${origin}/daniel/olimbo@@/decpro22`;
  browser('open', `${base}/entrar`);
  browser('wait', 'input[name=email]');
  let url = fillForm([['input[name=email]', email], ['input[name=password]', password]]);
  if (!url.includes('/verificacao')) fail(`Falha no login administrativo (url: ${url.replace(origin, '')}).`);
  url = fillForm([['input[name=answer]', env.QA_ADMIN_ANSWER]]);
  if (url.includes('/verificacao') || url.includes('/entrar')) fail('Falha na pergunta de segurança do admin.');
  browser('open', `${base}/clientes/verificacao`);
  browser('wait', '2000');
  if (browser('get', 'url').includes('/verificacao')) {
    url = fillForm([['input[name=answer]', env.QA_ADMIN_SENSITIVE]]);
    if (url.includes('/verificacao')) fail('Falha na senha da área sensível do admin.');
  }
  console.log(`Sessão ${session} autenticada como ${email} com verificação administrativa e área sensível liberada (5 min).`);
}
