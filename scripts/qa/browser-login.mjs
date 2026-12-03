// Logs a QA persona into an agent-browser session without exposing the password to the caller.
// Usage: node scripts/qa/browser-login.mjs <email@qa.test> <session> [origin]
import { spawnSync } from 'node:child_process';
import { loadEnv, QA_DOMAIN } from './lib.mjs';

const [email, session, origin = 'http://127.0.0.1:3001'] = process.argv.slice(2);
if (!email?.endsWith(QA_DOMAIN) || !session) { console.error('Uso: node scripts/qa/browser-login.mjs <email@qa.test> <sessão> [origem]'); process.exit(2); }
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) { console.error('Somente servidor local.'); process.exit(2); }
const password = loadEnv(['.env.qa']).QA_PASSWORD;
if (!password) { console.error('QA_PASSWORD ausente em .env.qa. Rode node scripts/qa/seed.mjs.'); process.exit(1); }

const browser = (...args) => { const run = spawnSync('agent-browser', ['--session', session, ...args], { encoding: 'utf8' }); if (run.status !== 0) throw new Error(`agent-browser ${args[0]} falhou`); return run.stdout.trim(); };
browser('open', `${origin}/entrar`);
browser('wait', '#login-email');
// The form hydrates after load and can clear early input: fill, confirm both values, retry.
for (let attempt = 1; ; attempt++) {
  browser('wait', String(1000 * attempt));
  browser('fill', '#login-email', email);
  browser('fill', '#login-password', password);
  if (browser('get', 'value', '#login-email') === email && browser('get', 'value', '#login-password').length === password.length) break;
  if (attempt === 3) { console.error('Formulário de login não manteve os valores após 3 tentativas.'); process.exit(1); }
}
browser('press', 'Enter');
browser('wait', '3000');
const url = browser('get', 'url').trim();
console.log(url.includes('/entrar') ? `Falha no login de ${email} (continua em /entrar).` : `Sessão ${session} autenticada como ${email}: ${url}`);
if (url.includes('/entrar')) process.exitCode = 1;
