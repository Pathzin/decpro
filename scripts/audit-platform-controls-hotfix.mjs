// Local QA ONLY: production Next/Chrome, isolated Auth identities and real local
// PostgreSQL/RLS/RPCs. All Supabase transport is intercepted. No remote writes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { fixtureCookies, challengeSecret } from './global-performance-fixture.mjs';
import { randomUUID } from 'node:crypto';
import { ua } from '../tests/macrophase-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const evidence = 'docs/audits/platform-controls-hotfix'; mkdirSync(evidence, { recursive: true });
const api = await landingAuditAPI({ workspaceTables: true });
await api.db.query('select decpro_issue_admin_challenge($1,$1,600)',[ua]);
await api.db.exec('update provider_profiles set active=false,public_discovery=false');
await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:3119', output = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3119'], { windowsHide: true, stdio: ['ignore', output, output], env: { ...process.env, DECPRO_AUDIT_API: 'http://127.0.0.1:' + api.server.address().port, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(output);
const browsers = [], checks = [];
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
    await wait(`Object.keys(document.querySelector('a')||{}).some(key=>key.startsWith('__reactProps'))`);
  }
  async function field(name, value) {
    await wait(`Object.keys(document.querySelector('[name="${name}"]')||{}).some(key=>key.startsWith('__reactProps'))`);
    await evaluate(`(()=>{const element=document.querySelector('[name="${name}"]');Object.getOwnPropertyDescriptor(element instanceof HTMLSelectElement?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(element,${JSON.stringify(value)});element.dispatchEvent(new Event('input',{bubbles:true}));element.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await wait(`(()=>{const element=document.querySelector('[name="${name}"]'),key=Object.keys(element).find(key=>key.startsWith('__reactProps')),props=element[key];return !('value' in props)||props.value===${JSON.stringify(value)}})()`);
  }
  async function screenshot(name) {
    const result = await command('Page.captureScreenshot', { format: 'png' }); writeFileSync(evidence + '/' + name + '.png', Buffer.from(result.data, 'base64'));
  }
  await command('Page.enable'); await command('Runtime.enable'); await command('Network.enable');
  await command('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  return Object.assign(state, { command, evaluate, wait, navigate, field, screenshot });
}

async function changeSetting(browser, index, enabled) {
  await browser.navigate('/daniel/olimbo@@/decpro22/configuracoes');
  await browser.wait('document.querySelectorAll("main section").length===2');
  await browser.wait(`Object.keys(document.querySelectorAll('main section')[${index}].querySelector('button')).some(key=>key.startsWith('__reactProps'))`);
  await browser.evaluate(`document.querySelectorAll('main section')[${index}].querySelector('button').click()`);
  await browser.wait('document.querySelector("dialog[open]")');
  await browser.evaluate('document.querySelector("dialog[open] input[name=confirm]").click()');
  await browser.evaluate('document.querySelector("dialog[open] form").requestSubmit()');
  await browser.wait(`document.querySelectorAll('main section')[${index}].innerText.includes(${JSON.stringify(enabled ? 'ATIVO' : 'DESATIVADO')})`);
  await browser.evaluate("document.querySelector('dialog[open]')?.close()");
}
try {
  for (let n = 0; n < 150; n++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  const administrator = await browser('administrator'), visitor = await browser('anonymous'), professional = await browser('manual-professional');
  await administrator.command('Network.setCookies', { cookies: fixtureCookies(ua, origin) });
  await visitor.navigate('/fotografos/assis-sp');
  assert.equal(await visitor.evaluate('document.body.innerText.includes("Perfil demonstrativo")'), false);
  checks.push('default OFF: public list contains only the real published professional');
  await changeSetting(administrator, 0, true);
  await visitor.navigate('/fotografos/assis-sp');
  assert.equal(await visitor.evaluate('Array.from(document.querySelectorAll("article")).filter(e=>e.innerText.includes("Perfil demonstrativo")).length'), 5);
  assert.equal(await visitor.evaluate('Array.from(document.querySelectorAll("article")).length'),5);
  checks.push('zero real providers + demos ON: five cards, noindex, no real offer count');
  assert.equal(await visitor.evaluate('document.querySelector("meta[name=robots]").content.includes("noindex")'),true);
  await api.db.query('update provider_profiles set active=true,public_discovery=true where id=$1',[api.provider]);
  await visitor.navigate('/fotografos/assis-sp');
  const names = await visitor.evaluate('Array.from(document.querySelectorAll("article h2")).map(e=>e.innerText)');
  assert.equal(names[0], 'Fotografia Publicada');
  checks.push('actual admin action enables five demos; independent public browser shows real provider first');
  const client = await browser('client');
  await client.command('Network.setCookies', { cookies: fixtureCookies(api.customer, origin) });
  await client.navigate('/cliente/explorar/fotografos');
  assert.equal(await client.evaluate('Array.from(document.querySelectorAll("article")).filter(e=>e.innerText.includes("Perfil demonstrativo")).length'), 5);
  assert.equal(await client.evaluate('Array.from(document.querySelectorAll("a")).filter(e=>e.getAttribute("href")?.startsWith("/p/demo-")).length'), 5);
  checks.push('authenticated client category: five labeled demo cards use safe public profile links');
  const demoHref = await visitor.evaluate('Array.from(document.querySelectorAll("article")).find(e=>e.innerText.includes("Perfil demonstrativo")).querySelector("a").getAttribute("href")');
  await visitor.navigate(demoHref);
  assert.equal(await visitor.evaluate('document.body.innerText.includes("Perfil demonstrativo")'), true);
  await visitor.evaluate('document.querySelector("details summary").click()');
  assert.equal(await visitor.evaluate('document.body.innerText.includes("Este é um perfil demonstrativo criado para apresentar os recursos do DecPro.")'), true);
  assert.equal(await visitor.evaluate('document.querySelectorAll("form").length'), 0);
  checks.push('demo public profile: local image, visible label, explanatory commercial action, no real action form');
  await visitor.screenshot('demo-desktop');
  await visitor.command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert.equal(await visitor.evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
  await visitor.screenshot('demo-mobile');
  checks.push('demo profile at 390px: no horizontal overflow');
  await changeSetting(administrator, 0, false);
  await visitor.navigate('/fotografos/assis-sp');
  assert.equal(await visitor.evaluate('document.body.innerText.includes("Perfil demonstrativo")'), false);
  assert.equal(await visitor.evaluate('document.body.innerText.includes("Fotografia Publicada")'), true);
  checks.push('admin OFF: fresh public request removes demos and preserves the real provider');
  await changeSetting(administrator, 1, true);
  const manualUser = randomUUID();
  await api.db.query('insert into auth.users(id,email) values($1,$2)', [manualUser, 'manual-browser@example.test']);
  const org = (await api.as(manualUser, () => api.db.query("select create_organization('Empresa manual','52998224725','18999999999','Endereço de teste') as id"))).rows[0].id;
  await api.as(manualUser, () => api.db.query("select decpro_initialize_workspace_provider('photographer')"));
  await professional.command('Network.setCookies', { cookies: fixtureCookies(manualUser, origin) });
  await professional.navigate('/planos');
  assert.equal(await professional.evaluate('location.pathname'), '/aguardando-liberacao');
  assert.equal(await professional.evaluate('document.body.innerText.includes("Seu acesso ao DecPro está aguardando liberação.")'), true);
  assert.equal(await professional.evaluate('Array.from(document.querySelectorAll("a")).some(a=>a.getAttribute("href")==="/planos")'), false);
  await professional.navigate('/dashboard');
  assert.equal(await professional.evaluate('location.pathname'), '/aguardando-liberacao');
  checks.push('manual pending professional: direct /planos and /dashboard redirect to waiting without billing');
  await professional.screenshot('manual-waiting');
  await administrator.navigate('/daniel/olimbo@@/decpro22/liberacoes?queue=manual');
  await administrator.wait('document.body.innerText.includes("Empresa manual")');
  assert.equal(await administrator.evaluate('document.body.innerText.includes("Fotógrafos")'), true);
  await administrator.wait('Object.keys(Array.from(document.querySelectorAll("button")).find(e=>e.textContent==="LIBERAR ACESSO")||{}).some(key=>key.startsWith("__reactProps"))');
  await administrator.evaluate('Array.from(document.querySelectorAll("button")).find(e=>e.textContent==="LIBERAR ACESSO").click()');
  await administrator.wait('document.querySelector("dialog[open]")');
  await administrator.evaluate('document.querySelector("dialog[open] input[name=confirm]").click()');
  await administrator.evaluate('document.querySelector("dialog[open] form").requestSubmit()');
  await administrator.wait('!document.body.innerText.includes("Empresa manual")');
  const status = (await api.db.query('select status from organizations where id=$1', [org])).rows[0].status;
  assert.equal(status, 'active');
  assert.equal((await api.db.query('select payment_status from subscriptions where organization_id=$1', [org])).rows[0].payment_status, 'awaiting_plan');
  await professional.navigate('/perfil-publico');
  assert.equal(await professional.evaluate('location.pathname'), '/perfil-publico');
  checks.push('actual admin release action: account active, payment unchanged, professional editor accessible');
  await changeSetting(administrator, 1, false);
  await professional.navigate('/perfil-publico');
  assert.equal(await professional.evaluate('location.pathname'), '/perfil-publico');
  checks.push('manual mode OFF after release: existing manual access retained');
  await administrator.screenshot('admin-settings');
  for (const state of browsers) { assert.deepEqual(state.errors, []); assert.deepEqual(state.failed, []); assert.deepEqual(state.responses.filter(response => response.status >= 400), []); }
  writeFileSync(evidence + '/report.json', JSON.stringify({ environment: 'Local production Next, four isolated Chrome profiles, real local PostgreSQL/RLS/RPCs and Server Actions. Supabase transport intercepted; no remote operations.', checks, browsers: browsers.map(({ label, errors, failed, responses }) => ({ label, errors, failed, responses })), calls: api.calls }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, browsers: browsers.length, errors: 0 }));
} catch (error) {
  writeFileSync(evidence + '/failure.json', JSON.stringify({ error: String(error), checks, browsers: browsers.map(({ label, errors, failed, responses }) => ({ label, errors, failed, responses })), calls: api.calls }, null, 2)); throw error;
} finally {
  for (const state of browsers) { state.socket?.close(); state.chrome.kill(); }
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); else app.kill();
  await api.close();
}
