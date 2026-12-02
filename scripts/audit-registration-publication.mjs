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
import { ua } from '../tests/macrophase-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const evidence = 'docs/audits/registration-publication'; mkdirSync(evidence, { recursive: true });
const api = await landingAuditAPI();
await api.db.exec("update provider_profiles set public_discovery=false;insert into provider_categories(id,name,display_name,slug,active) values('future_skill','Especialidade futura','Especialidade futura','especialidade-futura',true)");
const id = (await api.as(ua, () => api.db.query("select decpro_initialize_workspace_provider('photographer') as id"))).rows[0].id;
await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:3117', output = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3117'], { windowsHide: true, stdio: ['ignore', output, output], env: { ...process.env, DECPRO_AUDIT_API: 'http://127.0.0.1:' + api.server.address().port, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(output);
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
try {
  for (let n = 0; n < 150; n++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  const professional = await browser('professional'), visitor = await browser('anonymous');
  await visitor.navigate('/cadastro/decoradora');
  assert.equal(await visitor.evaluate('document.querySelector("select[name=category_id]").required'), true);
  assert.equal(await visitor.evaluate('!!document.querySelector("option[value=future_skill]")'), true);
  await visitor.field('category_id', 'photographer');
  checks.push('registration: required live category selector, including category created after build');
  await professional.command('Network.setCookies', { cookies: fixtureCookies(ua, origin) });
  await professional.navigate('/perfil-publico');
  assert.equal(await professional.evaluate('document.querySelector("[name=category_id]").value'), 'photographer');
  await professional.wait('document.body.innerText.includes("Rascunho privado")');
  assert.equal(await professional.evaluate('document.querySelector("button[value=publish]").disabled'), true);
  checks.push('editor: persisted registration category, private draft and visible missing fields');
  await professional.field('professional_name', 'Fotografia da Auditoria'); await professional.field('company_name', 'Fotografia da Auditoria'); await professional.field('city', 'Assis');
  await professional.wait('!document.querySelector("button[value=publish]").disabled');
  await professional.evaluate('document.querySelector("button[value=publish]").click()');
  await professional.wait('document.body.innerText.includes("Perfil publicado")&&document.body.innerText.includes("Publicado na busca pública")');
  const published = (await api.db.query('select active,public_discovery,public_slug,category_id from provider_profiles where id=$1', [id])).rows[0];
  assert.equal(published.active, true); assert.equal(published.public_discovery, true); assert.equal(published.category_id, 'photographer');
  checks.push('explicit Publish button: actual Server Action + atomic SQL persist both publication flags');
  await professional.screenshot('profile-desktop');
  await professional.command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await professional.evaluate('document.querySelector("footer button[value=publish]").scrollIntoView({behavior:"instant",block:"center"})');
  assert.ok(await professional.evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await professional.screenshot('profile-mobile'); checks.push('mobile 390px: publication controls fit, no horizontal overflow');
  await visitor.navigate('/');
  await visitor.field('service', 'fotografia'); await visitor.field('location', 'Assis - SP');
  await visitor.evaluate('document.querySelector("form[role=search]").requestSubmit()');
  await visitor.wait('location.pathname==="/fotografos/assis-sp"&&document.body.innerText.includes("Fotografia da Auditoria")');
  checks.push('separate anonymous browser: fotografia + Assis/SP finds the actual newly published profile');
  await visitor.evaluate(`document.querySelector('a[href="/p/${published.public_slug}"]').click()`);
  await visitor.wait('location.pathname==="/p/'+published.public_slug+'"&&document.body.innerText.includes("Fotografia da Auditoria")');
  await visitor.command('Page.reload'); await visitor.wait('document.readyState==="complete"&&document.body.innerText.includes("Fotografia da Auditoria")');
  checks.push('public card opens real public profile; refresh preserves publication');
  await professional.navigate('/perfil-publico');
  await professional.wait(`Object.keys(document.querySelector('input[name=active]')||{}).some(key=>key.startsWith('__reactProps'))`);
  await professional.evaluate('document.querySelector("input[name=active]").click()');
  await professional.wait(`(()=>{const input=document.querySelector('input[name=active]'),key=Object.keys(input).find(key=>key.startsWith('__reactProps'));return !input.checked&&!input[key].checked})()`);
  await professional.evaluate('document.querySelector("button[value=save]").click()');
  await professional.wait('document.body.innerText.includes("Rascunho privado")');
  await visitor.navigate('/fotografos/assis-sp');
  assert.equal(await visitor.evaluate('document.body.innerText.includes("Fotografia da Auditoria")'), false);
  checks.push('visibility OFF removes the profile from an independent anonymous request');
  await professional.field('category_id', 'future_skill'); await professional.evaluate('document.querySelector("button[value=publish]").click()');
  await professional.wait('document.body.innerText.includes("Publicado na busca pública")');
  await visitor.navigate('/especialidade-futura/assis-sp'); await visitor.wait('document.body.innerText.includes("Fotografia da Auditoria")');
  await visitor.navigate('/fotografos/assis-sp'); assert.equal(await visitor.evaluate('document.body.innerText.includes("Fotografia da Auditoria")'), false);
  checks.push('new category persists and is discoverable in its own category, excluded from the previous one');
  for (const state of browsers) { assert.deepEqual(state.errors, []); assert.deepEqual(state.failed, []); assert.deepEqual(state.responses.filter(response => response.status >= 400), []); }
  writeFileSync(evidence + '/report.json', JSON.stringify({ environment: 'Local production Next and two isolated Chrome profiles; synthetic Auth transport, actual Server Actions/PostgreSQL/RLS/RPCs; no remote operations.', checks, browsers: browsers.map(({ label, errors, failed, responses }) => ({ label, errors, failed, responses })), calls: api.calls }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, browsers: browsers.length, errors: 0 }));
} catch (error) {
  writeFileSync(evidence + '/failure.json', JSON.stringify({ error: String(error), checks, browsers: browsers.map(({ label, errors, failed, responses }) => ({ label, errors, failed, responses })), calls: api.calls }, null, 2)); throw error;
} finally {
  for (const state of browsers) { state.socket?.close(); state.chrome.kill(); }
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); else app.kill();
  await api.close();
}
