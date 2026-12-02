// Local QA only. Real Next/Chrome + in-memory PostgreSQL/RLS; all Supabase
// transport is intercepted. Passwords, signing material and identities are fake.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { fixtureCookies, challengeSecret, authUser } from './global-performance-fixture.mjs';
import { ua, ub } from '../tests/macrophase-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const evidence = 'docs/audits/admin-auth-flow'; mkdirSync(evidence, { recursive: true });
const real = await landingAuditAPI({ workspaceTables: true });
await new Promise(resolve => real.server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:3136', tokens = new Map(), checks = [], browsers = [];
const credentials = { password: 'isolated-password', answer: 'isolated-answer', sensitive: 'isolated-sensitive' };
const serviceKey = 'isolated-audit-service-key';
const initial = fixtureCookies(ua, origin).slice(0, 1);
const oldSession = JSON.parse(Buffer.from(initial[0].value.slice(7), 'base64url'));
tokens.set(oldSession.access_token, { user: ua, session: ua });
const forwarded = 'http://127.0.0.1:' + real.server.address().port;
const proxy = createServer(async (req, res) => {
  try {
    let raw = ''; for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw), path = new URL(input.url).pathname;
    const token = (input.authorization || '').replace(/^Bearer /i, '');
    const actor = tokens.get(token);
    res.setHeader('Content-Type', 'application/json');
    if (path.includes('/auth/v1/')) {
      if (path.endsWith('/token')) {
        const payload = JSON.parse(input.body || '{}');
        if (payload.password !== credentials.password || !['admin@example.test', 'member@example.test'].includes(payload.email)) { res.statusCode = 400; res.end(JSON.stringify({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' })); return; }
        const user = payload.email === 'admin@example.test' ? ua : ub, session = randomUUID();
        await real.owner(() => real.db.query('insert into auth.sessions(id,user_id) values($1,$2)', [session, user]));
        const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
        const now = Math.floor(Date.now() / 1000);
        const access = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({ sub: user, aud: 'authenticated', role: 'authenticated', exp: now + 3600, iat: now, session_id: session }) + '.' + Buffer.alloc(32, 1).toString('base64url');
        tokens.set(access, { user, session });
        res.end(JSON.stringify({ access_token: access, refresh_token: randomUUID(), token_type: 'bearer', expires_in: 3600, user: { ...authUser(user), email: payload.email } })); return;
      }
      if (path.endsWith('/logout')) { for (const [key, item] of tokens) if (item.user === actor?.user) tokens.delete(key); res.statusCode = 204; res.end(); return; }
      if (path.endsWith('/jwks.json')) { res.end(JSON.stringify({ keys: [] })); return; }
      if (!actor) { res.statusCode = 401; res.end(JSON.stringify({ code: 'session_not_found', msg: 'Session unavailable' })); return; }
      res.end(JSON.stringify(authUser(actor.user))); return;
    }
    if (token === serviceKey && path.includes('/rpc/')) {
      const name = path.split('/').at(-1), params = JSON.parse(input.body || '{}');
      assert.ok(['decpro_issue_admin_challenge', 'decpro_issue_sensitive_challenge'].includes(name));
      const values = [params.p_user_id, params.p_session_id]; if (name === 'decpro_issue_admin_challenge') values.push(params.p_ttl);
      await real.owner(() => real.db.query(`select public.${name}(${values.map((_, i) => '$' + (i + 1)).join(',')})`, values));
      res.end('null'); return;
    }
    const response = await fetch(forwarded, { method: 'POST', body: raw });
    res.statusCode = response.status; res.end(await response.text());
  } catch { res.statusCode = 500; res.end(JSON.stringify({ message: 'Isolated audit request failed' })); }
});
await new Promise(resolve => proxy.listen(0, '127.0.0.1', resolve));
const api = { server: proxy };
const log = openSync(evidence + '/server.log', 'w');
// @next/env expands inherited values for names also declared in .env.local.
// Escape dollars only in this child's fake bcrypt hashes; never edit real env.
const fixtureHash = value => bcrypt.hashSync(value, 4).replaceAll('$', '\\$');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3136'], { windowsHide: true, stdio: ['ignore', log, log], env: { ...process.env, DECPRO_AUDIT_API: 'http://127.0.0.1:' + proxy.address().port, ADMIN_CHALLENGE_SECRET: challengeSecret, ADMIN_SECURITY_QUESTION: 'Pergunta administrativa de teste', ADMIN_SECURITY_ANSWER_HASH: fixtureHash(credentials.answer), ADMIN_SENSITIVE_DATA_HASH: fixtureHash(credentials.sensitive), SUPABASE_SERVICE_ROLE_KEY: serviceKey } }); closeSync(log);

async function browser(label) {
  const directory = mkdtempSync(join(tmpdir(), 'decpro-publication-' + label));
  const chrome = spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const state = { label, chrome, errors: [], failed: [], responses: [] }; browsers.push(state);
  let port;
  for (let n = 0; n < 150; n++) { try { port = readFileSync(join(directory, 'DevToolsActivePort'), 'utf8').split('\n')[0]; break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  const socket = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); state.socket = socket;
  await new Promise((r, j) => { socket.onopen = r; socket.onerror = j; });
  let next = 0; const pending = new Map();
  socket.onmessage = event => {
    const data = JSON.parse(event.data);
    if (data.method === 'Runtime.exceptionThrown') state.errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
    if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') state.errors.push(data.params.args.map(arg => arg.description || arg.value).join(' '));
    if (data.method === 'Network.responseReceived') state.responses.push({ url: data.params.response.url, status: data.params.response.status });
    if (data.method === 'Network.loadingFailed' && !data.params.canceled) state.failed.push(data.params.errorText);
    if(data.method==='Fetch.requestPaused') { const p=data.params,r=p.request; (async()=>{if(r.method==='OPTIONS'){await command('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:204,responseHeaders:[{name:'Access-Control-Allow-Origin',value:origin},{name:'Access-Control-Allow-Headers',value:'*'},{name:'Access-Control-Allow-Methods',value:'GET,POST,OPTIONS'}]});return;}const response=await fetch('http://127.0.0.1:'+api.server.address().port+'/request',{method:'POST',body:JSON.stringify({url:r.url,method:r.method,authorization:r.headers.authorization||r.headers.Authorization,accept:r.headers.accept||r.headers.Accept,body:r.postData||null})});await command('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:response.status,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:origin}],body:Buffer.from(await response.text()).toString('base64')});})().catch(e=>state.errors.push(String(e)));return;}
    if (!data.id) return;
    const item = pending.get(data.id); if (!item) return; pending.delete(data.id); clearTimeout(item.timer);
    if (data.error) item.reject(Error(data.error.message)); else item.resolve(data.result);
  };
  const command = (method, params = {}) => new Promise((resolve, reject) => {
    const call = ++next, timer = setTimeout(() => reject(Error(method)), 30000);
    pending.set(call, { resolve, reject, timer }); socket.send(JSON.stringify({ id: call, method, params }));
  });
  const evaluate = async expression => {
    const response = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    return response.result.value;
  };
  async function wait(expression) {
    for (let n = 0; n < 400; n++) { if (await evaluate('Boolean(' + expression + ')')) return; await new Promise(r => setTimeout(r, 40)); }
    throw Error('Wait ' + expression + ' at ' + await evaluate('location.href'));
  }
  async function navigate(path) {
    await command('Page.navigate', { url: origin + path });
    await wait('document.readyState==="complete"&&document.querySelector("h1")');
    await evaluate('document.fonts.ready');
    await wait('Array.from(document.images).filter(image=>image.loading!=="lazy").every(image=>image.complete&&image.naturalWidth>0)');
    await wait(`Object.keys(document.querySelector('a')||{}).some(key=>key.startsWith('__reactProps'))`);
  }
  async function field(name, value) {
    await wait(`Object.keys((document.querySelector('dialog[open] [name="${name}"]')||document.querySelector('form [name="${name}"]'))||{}).some(key=>key.startsWith('__reactProps'))`);
    await evaluate(`(()=>{const element=(document.querySelector('dialog[open] [name="${name}"]')||document.querySelector('form [name="${name}"]'));Object.getOwnPropertyDescriptor(element instanceof HTMLSelectElement?HTMLSelectElement.prototype:element instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(element,${JSON.stringify(value)});element.dispatchEvent(new Event('input',{bubbles:true}));element.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await wait(`(()=>{const element=(document.querySelector('dialog[open] [name="${name}"]')||document.querySelector('form [name="${name}"]')),key=Object.keys(element).find(key=>key.startsWith('__reactProps')),props=element[key];return !('value' in props)||props.value===${JSON.stringify(value)}})()`);
  }
  async function screenshot(name) {
    await evaluate('Promise.all(Array.from(document.images).filter(image=>image.complete).map(image=>image.decode().catch(()=>{}))).then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))');
    const result = await command('Page.captureScreenshot', { format: 'png' }); writeFileSync(evidence + '/' + name + '.png', Buffer.from(result.data, 'base64'));
  }
  await command('Page.enable'); await command('Runtime.enable'); await command('Network.enable');
  await command('Fetch.enable',{patterns:[{urlPattern:'*/rest/v1/*'},{urlPattern:'*/auth/v1/*'}]});
  await command('Page.addScriptToEvaluateOnNewDocument',{source:"window.WebSocket=class extends EventTarget{static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;readyState=3;constructor(){super()}send(){}close(){}}"});
  await command('Page.enable'); await command('Runtime.enable'); await command('Network.enable');
  await command('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  return Object.assign(state, { command, evaluate, wait, navigate, field, screenshot });
}


try {
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} await new Promise(resolve => setTimeout(resolve, 100)); }
  const admin = await browser('admin-auth');
  const check = number => { checks.push({ case: number, result: 'AUTORIZADO' }); };
  const submit = async (name, value) => { await admin.field(name, value); await admin.evaluate(`document.querySelector('form [name="${name}"]').form.requestSubmit()`); };
  const login = async (email, password) => { await admin.field('email', email); await submit('password', password); };
  await admin.navigate('/daniel/olimbo@@/decpro22/entrar');
  assert.ok(await admin.evaluate('!!document.querySelector("input[name=email]")&&!!document.querySelector("input[name=password]")&&!document.querySelector("input[name=answer]")')); check(1);
  await admin.navigate('/daniel/olimbo@@/decpro22/verificacao'); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/entrar"'); check(2);
  await login('admin@example.test', 'incorrect'); await admin.wait('document.body.innerText.includes("Usuário ou senha incorretos.")'); check(3);
  await login('member@example.test', credentials.password); await admin.wait('document.body.innerText.includes("Acesso administrativo não autorizado.")'); check(4);
  await login('admin@example.test', credentials.password); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/verificacao"&&document.querySelector("input[name=answer]")'); check(5);
  await submit('answer', 'incorrect'); await admin.wait('document.body.innerText.includes("Resposta incorreta.")'); check(6);
  await submit('answer', credentials.answer); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/empresas"&&document.querySelector("h1")?.textContent.includes("Empresas")'); check(7);
  await admin.navigate('/daniel/olimbo@@/decpro22/configuracoes'); assert.equal(await admin.evaluate('!!document.querySelector("input[name=answer]")'), false); check(8);
  const next = '/daniel/olimbo@@/decpro22/clientes?tab=users&page=1';
  await admin.navigate(next); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/clientes/verificacao"&&document.body.innerText.includes("Acesso protegido")');
  assert.equal(await admin.evaluate('document.body.innerText.includes("Pergunta administrativa de teste")'), false); check(9);
  await submit('answer', 'incorrect'); await admin.wait('document.body.innerText.includes("Senha de acesso incorreta.")'); check(10);
  await submit('answer', credentials.sensitive); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/clientes"&&location.search.includes("tab=users")&&document.querySelector("h1")?.textContent==="Clientes"'); check(11);
  await real.owner(() => real.db.exec("update decpro_private.sensitive_challenges set expires_at=now()-interval '1 second'"));
  await admin.navigate(next); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/clientes/verificacao"'); check(12);
  // Re-grant before logout: revocation is checked against a live sensitive grant.
  await submit('answer', credentials.sensitive); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/clientes"');
  await admin.evaluate("document.querySelectorAll('details').forEach(x=>x.open=true);Array.from(document.querySelectorAll('form button')).find(x=>x.textContent.trim()==='Sair').click()");
  await admin.wait('location.pathname==="/entrar"');
  const remaining = await real.owner(() => real.db.query('select count(*)::int n from decpro_private.admin_challenges'));
  assert.equal(remaining.rows[0].n, 0);
  await admin.navigate('/daniel/olimbo@@/decpro22/clientes'); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/entrar"'); check(13);
  // An earlier, independent Supabase session must neither skip login nor be
  // signed out by GET. Restore it as a fixture, not an admin authorization.
  tokens.set(oldSession.access_token, { user: ua, session: ua });
  await admin.command('Network.setCookies', { cookies: initial });
  await admin.navigate('/daniel/olimbo@@/decpro22/entrar');
  assert.ok(await admin.evaluate('!!document.querySelector("input[name=email]")&&!!document.querySelector("input[name=password]")'));
  assert.ok(tokens.has(oldSession.access_token));
  await admin.navigate('/daniel/olimbo@@/decpro22/verificacao'); await admin.wait('location.pathname==="/daniel/olimbo@@/decpro22/entrar"'); check(14);
  await admin.screenshot('login-old-session');
  assert.equal(admin.errors.length, 0, 'Browser console must have no errors');
  assert.equal(admin.failed.length, 0, 'Browser network must have no failed requests');
  const report = { isolated: true, remoteChanges: false, checks: checks.sort((a, b) => a.case - b.case), consoleErrors: admin.errors.length, failedRequests: admin.failed.length };
  writeFileSync(evidence + '/report.json', JSON.stringify(report, null, 2) + '\n');
  console.log('AUTORIZADO: 14/14; console VÁLIDO; Supabase remoto sem alterações.');
} catch {
  const diagnostic = browsers[0] ? await browsers[0].evaluate(`({path:location.pathname,alert:document.querySelector('[role="alert"]')?.textContent||null,answerField:!!document.querySelector('input[name=answer]'),consoleErrors:${browsers[0].errors.length}})`).catch(() => null) : null;
  if (browsers[0]) await browsers[0].screenshot('failure').catch(() => {});
  writeFileSync(evidence + '/report.json', JSON.stringify({ isolated: true, checks, result: 'INVÁLIDO', lastCompleted: checks.at(-1)?.case || 0, diagnostic }, null, 2) + '\n');
  console.error('INVÁLIDO: auditoria interrompida após cenário ' + (checks.at(-1)?.case || 0)); process.exitCode = 1;
} finally {
  for (const b of browsers) { b.socket?.close(); spawnSync('taskkill', ['/PID', String(b.chrome.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); }
  app.kill(); proxy.close(); await real.close();
}
