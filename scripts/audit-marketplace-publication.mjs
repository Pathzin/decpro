// Real local Next pages/Server Actions, Sharp uploads and PostgreSQL RLS.
// Authentication transport is synthetic; all Supabase requests stay local.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { fixture, a, ua, customer } from '../tests/macrophase-fixture.mjs';
import { fixtureResponse, fixtureCookies, authUser, challengeSecret } from './global-performance-fixture.mjs';

// Use Next's bundled CDP transport; Node's native WebSocket stalls on this Chrome.
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');

const evidence = 'docs/audits/marketplace-publication'; mkdirSync(evidence, { recursive: true });
const { db, as } = await fixture();
await db.query("update client_profiles set city='Cândido Mota',event_date='2035-11-15',budget=1000 where user_id=$1", [customer]);
const stored = new Map(), calls = [], checks = [], errors = [], allowedTables = new Set(['provider_profiles', 'provider_portfolio', 'provider_service_areas', 'provider_categories', 'client_profiles', 'client_favorites']);
let queue = Promise.resolve(), app, chrome, browser;
async function response(input) {
  const url = new URL(input.url), path = url.pathname;
  let actor; try { actor = JSON.parse(Buffer.from((input.authorization || '').split('.')[1], 'base64url')).sub; } catch { actor = customer; }
  if (path.startsWith('/auth/v1/')) return { data: authUser(actor) };
  if (path.includes('/rest/v1/rpc/')) {
    const name = path.split('/').at(-1), args = JSON.parse(input.body || '{}');
    if (!/^decpro_[a-z_]+$/.test(name)) throw Error('Invalid RPC');
    const entries = Object.entries(args); for (const [key] of entries) assert.match(key, /^p_[a-z_]+$/);
    const data = await as(actor, async () => (await db.query(`select public.${name}(${entries.map(([key], i) => key + ' => $' + (i + 1)).join(',')}) as result`, entries.map(([, value]) => value))).rows[0].result);
    calls.push({ actor, rpc: name, args }); return { data };
  }
  if (path.includes('/storage/v1/')) {
    if (path.includes('/object/sign/') && input.method === 'POST') {
      const { paths } = JSON.parse(input.body);
      const visible = await as(actor, () => db.query("select name from storage.objects where bucket_id='decpro-providers'"));
      return { data: paths.map(name => ({ path: name, signedURL: visible.rows.some(r => r.name === name) ? '/object/sign/decpro-providers/' + name + '?token=local-audit' : null })) };
    }
    if (path.includes('/object/sign/') && input.method === 'GET') {
      const name = path.split('/decpro-providers/')[1];
      const visible = await as(actor, () => db.query("select name from storage.objects where bucket_id='decpro-providers' and name=$1", [name]));
      if (!visible.rows.length || !stored.has(name)) throw Error('Private image access denied');
      return { bytes: stored.get(name), type: 'image/webp' };
    }
    if (path.includes('/object/decpro-providers/') && input.method === 'POST') {
      const name = decodeURIComponent(path.split('/decpro-providers/')[1]);
      assert.ok(input.bytes, 'real Sharp upload bytes received');
      await as(actor, () => db.query("insert into storage.objects(bucket_id,name) values('decpro-providers',$1)", [name]));
      stored.set(name, Buffer.from(input.bytes, 'base64')); return { data: { Key: 'decpro-providers/' + name } };
    }
    if (input.method === 'DELETE') {
      for (const name of JSON.parse(input.body).prefixes) { await as(actor, () => db.query("delete from storage.objects where bucket_id='decpro-providers' and name=$1", [name])); stored.delete(name); }
      return { data: [] };
    }
    throw Error('Unhandled local storage request: ' + path);
  }
  const table = path.split('/').at(-1);
  if (allowedTables.has(table)) {
    assert.equal(input.method, 'GET');
    const select = url.searchParams.get('select') || '*'; assert.match(select, /^(\*|[a-z_,]+)$/);
    const params = [], conditions = [];
    for (const [key, value] of url.searchParams) {
      if (['select', 'order', 'limit', 'offset'].includes(key)) continue;
      assert.match(key, /^[a-z_]+$/);
      if (value.startsWith('eq.')) { params.push(value.slice(3)); conditions.push(key + '=$' + params.length); }
      else if (value === 'is.null') conditions.push(key + ' is null');
      else throw Error('Unhandled local filter ' + key + ':' + value);
    }
    const order = (url.searchParams.get('order') || '').split(',').filter(Boolean).map(value => { const [key, direction] = value.split('.'); assert.match(key, /^[a-z_]+$/); return key + (direction === 'desc' ? ' desc' : ' asc'); });
    const query = `select ${select} from public.${table}${conditions.length ? ' where ' + conditions.join(' and ') : ''}${order.length ? ' order by ' + order.join(',') : ''} limit ${Math.min(1000, Number(url.searchParams.get('limit') || 1000))} offset ${Number(url.searchParams.get('offset') || 0)}`;
    const data = (await as(actor, () => db.query(query, params))).rows;
    return { data: input.accept?.includes('vnd.pgrst.object') ? data[0] || null : data, count: data.length };
  }
  return { data: fixtureResponse(input) };
}
const api = createServer(async (req, res) => {
  if (req.url !== '/request') { res.statusCode = 404; return res.end(); }
  let raw = ''; for await (const chunk of req) raw += chunk;
  const work = queue.then(() => response(JSON.parse(raw))); queue = work.catch(() => {});
  try {
    const result = await work; res.setHeader('Content-Type', result.type || 'application/json');
    if (result.count !== undefined) res.setHeader('Content-Range', `0-${Math.max(0, result.count - 1)}/${result.count}`);
    res.end(result.bytes || JSON.stringify(result.data));
  } catch (error) { errors.push(String(error)); res.statusCode = 400; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ message: error.message, code: error.code })); }
});
await new Promise(r => api.listen(0, '127.0.0.1', r));
const apiOrigin = 'http://127.0.0.1:' + api.address().port, origin = 'http://127.0.0.1:3115';
function connect(url) {
  const socket = new WebSocket(url), pending = new Map(), posts = new Set(); let id = 0;
  const ready = new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = async event => {
    const m = JSON.parse(event.data);
    if (m.method === 'Network.requestWillBeSent' && m.params.request.method === 'POST' && m.params.request.url.startsWith(origin)) posts.add(m.params.requestId);
    if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') posts.delete(m.params.requestId);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.description || a.value).join(' '));
    if (m.method === 'Fetch.requestPaused') {
      const request = m.params.request;
      try {
        const work = queue.then(() => response({ url: request.url, method: request.method, authorization: request.headers.Authorization || request.headers.authorization, accept: request.headers.Accept || request.headers.accept, body: request.postData })); queue = work.catch(() => {});
        const result = await work;
        await command('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: result.type || 'application/json' }, { name: 'Access-Control-Allow-Origin', value: origin }, { name: 'Access-Control-Allow-Headers', value: '*' }], body: (result.bytes || Buffer.from(JSON.stringify(result.data))).toString('base64') });
      } catch (error) { errors.push(String(error)); await command('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'Failed' }); }
    }
    if (!m.id) return; const p = pending.get(m.id); if (!p) return; pending.delete(m.id); clearTimeout(p.timer); if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result);
  };
  function command(method, params = {}) { return new Promise((resolve, reject) => { const current = ++id, timer = setTimeout(() => reject(Error(method)), 30000); pending.set(current, { resolve, reject, timer }); socket.send(JSON.stringify({ id: current, method, params })); }); }
  const evaluate = async expression => { const r = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const wait = async expression => { for (let i = 0; i < 300; i++) { if (await evaluate('Boolean(' + expression + ')')) return; await new Promise(r => setTimeout(r, 40)); } throw Error('Wait ' + expression); };
  async function idle() { await new Promise(r => setTimeout(r, 150)); for (let i = 0; posts.size && i < 300; i++) await new Promise(r => setTimeout(r, 40)); assert.equal(posts.size, 0, 'Server Action response fully consumed'); }
  return { socket, ready, command, evaluate, wait, idle, async navigate(path) { await idle(); await command('Page.navigate', { url: origin + path }); await wait(`location.pathname===${JSON.stringify(path.split('?')[0])}&&document.readyState==='complete'&&!document.querySelector('[data-route-loading]')`); await new Promise(r => setTimeout(r, 200)); } };
}
const connections = [];
try {
  const out = openSync(evidence + '/server.log', 'w');
  app = spawn(process.execPath, ['--require', './scripts/publication-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3115'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} if (i === 149) throw Error('Next did not start'); await new Promise(r => setTimeout(r, 100)); }
  const directory = mkdtempSync(join(tmpdir(), 'decpro-publication-'));
  chrome = spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let port; for (let i = 0; i < 150; i++) { try { port = readFileSync(join(directory, 'DevToolsActivePort'), 'utf8').split('\n')[0]; break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  const meta = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json(); browser = connect(meta.webSocketDebuggerUrl); await browser.ready;
  async function tab(actor, incognito = false) {
    const context = incognito ? (await browser.command('Target.createBrowserContext')).browserContextId : undefined;
    const { targetId } = await browser.command('Target.createTarget', { url: 'about:blank', ...(context ? { browserContextId: context } : {}) });
    await new Promise(r => setTimeout(r, 300));
    const pages = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); const target = pages.find(p => p.id === targetId); assert.ok(target?.webSocketDebuggerUrl, 'Chrome target ready');
    const page = connect(target.webSocketDebuggerUrl); await page.ready; connections.push(page);
    await page.command('Page.enable'); await page.command('Runtime.enable'); await page.command('Network.enable');
    await page.command('Network.setBypassServiceWorker', { bypass: true });
    await page.command('Fetch.enable', { patterns: [{ urlPattern: '*/auth/v1/*' }, { urlPattern: '*/rest/v1/*' }, { urlPattern: '*/storage/v1/*' }] });
    await page.command('Network.setCookies', { cookies: fixtureCookies(actor, origin) });
    await page.command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false }); return page;
  }
  const professional = await tab(ua), client = await tab(customer, true);
  await professional.navigate('/perfil-publico'); await professional.wait('document.querySelector("input[name=professional_name]")');
  async function setField(name, value) {
    await professional.evaluate(`(()=>{const e=document.querySelector('[name=${name}]');Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  }
  for (const [name, value] of Object.entries({ professional_name: 'Mariana Silva', company_name: 'Fotografia Publicada', category_id: 'photographer', city: 'Cândido Mota', state: 'SP', starting_price: '250000' })) await setField(name, value);
  await professional.evaluate(`document.querySelector('input[name=active]').click();document.querySelector('input[name=professional_name]').form.requestSubmit()`);
  await professional.wait(`document.body.innerText.includes('Alterações salvas')`);
  await professional.idle();
  const provider = (await db.query('select id from provider_profiles where organization_id=$1', [a])).rows[0].id;
  assert.equal((await db.query('select active from provider_profiles where id=$1', [provider])).rows[0].active, true); checks.push('normal session: real profile form saves published photographer');
  const imagePath = join(process.cwd(), evidence, 'upload.png'); await sharp({ create: { width: 128, height: 128, channels: 3, background: '#bc9155' } }).png().toFile(imagePath);
  for (const kind of ['avatar', 'portfolio']) {
    const { root } = await professional.command('DOM.getDocument');
    const { nodeId } = await professional.command('DOM.querySelector', { nodeId: root.nodeId, selector: `form:has(input[name=kind][value=${kind}]) input[type=file]` });
    assert.ok(nodeId, kind + ' input'); await professional.command('DOM.setFileInputFiles', { nodeId, files: [imagePath] });
    await professional.wait(`document.querySelector('form:has(input[name=kind][value=${kind}]) button[type=submit]')`);
    await professional.evaluate(`document.querySelector('form:has(input[name=kind][value=${kind}])').requestSubmit()`);
    await professional.wait(`document.querySelector('form:has(input[name=kind][value=${kind}]) [role=status]')?.innerText.includes('Imagem publicada')`);
    await professional.idle();
  }
  assert.equal(stored.size, 4); checks.push('normal session: avatar and portfolio through real upload/Sharp/Storage/RPC');
  await professional.navigate('/perfil-publico'); await professional.wait('document.querySelector("input[name=professional_name]")');
  async function assertCards(page, path, expected, label) {
    await page.navigate(path); await page.wait(`document.querySelector('h1,h2')&&!document.body.innerText.includes('Carregando profissionais')`);
    await page.wait(`!document.querySelector('[data-route-loading]')`);
    const count = await page.evaluate(`document.querySelectorAll('a[href^="/cliente/profissionais/${provider}"]').length`);
    assert.equal(count > 0, expected, path + ' card visibility'); checks.push(label || path);
  }
  await assertCards(client, '/cliente/explorar', true, 'incognito: Explore shows one actual published photographer');
  assert.equal(await client.evaluate(`document.querySelectorAll('a[href^="/cliente/profissionais/${provider}"]').length`), 1, 'one provider renders exactly one preview card');
  await client.evaluate(`window.__publicationNavigation=1;document.querySelector('a[aria-label="Explorar Fotógrafos"]').click()`);
  await client.wait(`location.pathname==='/cliente/fotografos'&&document.querySelector('a[href^="/cliente/profissionais/${provider}"]')`);
  assert.equal(await client.evaluate('window.__publicationNavigation'), 1, 'App Router navigation does not reload document'); checks.push('App Router category navigation retains the published card');
  await assertCards(client, '/cliente/explorar/fotografos', true);
  await assertCards(client, '/cliente/fotografos', true);
  await assertCards(client, '/cliente/fotografos?city=Candido%20Mota&state=SP', true);
  await assertCards(client, '/cliente/explorar?q=Fotografia', true, 'search uses the same public source');
  await assertCards(client, '/cliente/explorar?q=MissingProfessional', false);
  await assertCards(client, '/cliente/filmmakers', false);
  await assertCards(client, '/cliente/fotografos?city=Palmital&state=SP', false);
  await professional.evaluate(`(()=>{const fields=[...document.querySelectorAll('input')];const city=fields.find(e=>e.placeholder==='Ex.: Cândido Mota');if(!city)throw Error('Service-area city input missing');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(city,'Palmital');city.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await setField('region_state', 'SP');
  await professional.evaluate(`[...document.querySelectorAll('button')].find(e=>e.innerText.includes('Adicionar região')).click()`);
  await professional.evaluate(`document.querySelector('input[name=professional_name]').form.requestSubmit()`); await professional.wait(`document.body.innerText.includes('Alterações salvas')`);
  await professional.idle();
  await assertCards(client, '/cliente/fotografos?city=Palmital&state=SP', true, 'service-area match after profile update');
  await professional.evaluate(`document.querySelector('input[name=active]').click();document.querySelector('input[name=professional_name]').form.requestSubmit()`); await professional.wait(`document.body.innerText.includes('Alterações salvas')`);
  await professional.idle();
  await assertCards(client, '/cliente/fotografos', false, 'visibility OFF removes published card');
  await professional.evaluate(`document.querySelector('input[name=active]').click();document.querySelector('input[name=professional_name]').form.requestSubmit()`); await professional.wait(`document.body.innerText.includes('Alterações salvas')`);
  await professional.idle();
  await assertCards(client, '/cliente/fotografos', true, 'visibility ON restores card');
  await client.command('Page.reload', { ignoreCache: true }); await client.wait(`document.querySelector('a[href^="/cliente/profissionais/${provider}"]')`); checks.push('F5 retains card');
  const fresh = await tab(customer, true); await assertCards(fresh, '/cliente/fotografos', true, 'new isolated incognito context retains card');
  await client.navigate('/cliente/profissionais/' + provider); await client.wait(`document.querySelector('h1')?.innerText==='Mariana Silva'`);
  await client.wait(`document.querySelectorAll('img[src*="/storage/v1/object/sign/decpro-providers/"]').length>=2`);
  await client.wait(`[...document.querySelectorAll('img[src*="/storage/v1/object/sign/decpro-providers/"]')].every(image=>image.complete&&image.naturalWidth>0)`); checks.push('client reads persisted avatar and portfolio through authorized signed images');
  for (const page of connections) await page.idle();
  assert.deepEqual(errors, []);
  writeFileSync(evidence + '/report.json', JSON.stringify({ environment: 'Actual local Next/Chrome, two separate cookie stores and a fresh incognito context; real Server Actions/Sharp/PostgreSQL RLS. Synthetic authentication transport; no remote Supabase verification or writes.', checks, errors, calls }, null, 2));
  console.log(JSON.stringify({ checks: checks.length, errors: errors.length }));
} catch (error) { writeFileSync(evidence + '/failure.json', JSON.stringify({ error: String(error), checks, errors, calls }, null, 2)); throw error; }
finally {
  for (const page of connections) page.socket.close(); browser?.socket.close(); chrome?.kill();
  if (app) { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); else app.kill(); }
  api.close(); await queue; await db.close();
}
