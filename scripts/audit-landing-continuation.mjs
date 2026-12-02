// Actual production Next/Chrome. Auth transport is synthetic; public RPC/RLS is real local PostgreSQL.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { fixtureCookies, challengeSecret } from './global-performance-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const evidence = 'docs/audits/landing-continuation'; mkdirSync(evidence, { recursive: true });
const api = await landingAuditAPI(); await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3116';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3116'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
let socket, chrome; const views = [], checks = [], errors = [], requests = [];
try {
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} if (i === 149) throw Error('Next did not start'); await new Promise(r => setTimeout(r, 100)); }
  const directory = mkdtempSync(join(tmpdir(), 'decpro-landing-'));
  chrome = spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let port; for (let i = 0; i < 150; i++) { try { port = readFileSync(join(directory, 'DevToolsActivePort'), 'utf8').split('\n')[0]; break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); socket = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise((r, j) => { socket.onopen = r; socket.onerror = j; });
  let id = 0; const pending = new Map(), navigating = new Set();
  socket.onmessage = event => {
    const m = JSON.parse(event.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.description || a.value).join(' '));
    if (m.method === 'Network.requestWillBeSent') { requests.push(m.params.request.url); if (['Document','Fetch'].includes(m.params.type) && m.params.request.url.startsWith(origin)) navigating.add(m.params.requestId); }
    if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') navigating.delete(m.params.requestId);
    if (!m.id) return; const p = pending.get(m.id); if (!p) return; pending.delete(m.id); clearTimeout(p.timer); if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result);
  };
  const command = (method, params = {}) => new Promise((resolve, reject) => { const current = ++id, timer = setTimeout(() => reject(Error(method)), 30000); pending.set(current, { resolve, reject, timer }); socket.send(JSON.stringify({ id: current, method, params })); });
  const evaluate = async expression => { const r = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  async function wait(expression) { for (let i = 0; i < 300; i++) { if (await evaluate('Boolean(' + expression + ')')) return; await new Promise(r => setTimeout(r, 30)); } throw Error('Wait ' + expression + ' at ' + await evaluate('JSON.stringify({href:location.href,ready:document.readyState,title:document.title})')); }
  async function settle() { await new Promise(r => setTimeout(r, 150)); for (let i = 0; navigating.size && i < 400; i++) await new Promise(r => setTimeout(r, 30)); assert.equal(navigating.size, 0, 'route transport settled'); }
  async function navigate(path = '/', expected = path.split('?')[0]) { await settle(); await command('Page.navigate', { url: origin + path }); await wait(`location.pathname===${JSON.stringify(expected)}&&document.readyState==='complete'`); await wait('document.querySelector("h1")'); await evaluate('document.fonts.ready'); await settle(); await wait(`Object.keys(document.querySelector('a[href="/"]')||document.querySelector('a')||{}).some(key=>key.startsWith('__reactProps'))`); }
  async function setField(name, value) { await evaluate(`(()=>{const e=document.querySelector('[name=${name}]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`); }
  async function submit(service, city) { await setField('service', service); await setField('location', city); await evaluate('document.querySelector("form[role=search]").requestSubmit()'); }
  async function screenshot(name, full = false) { if (full) await evaluate(`Promise.all([...document.images].map(image=>{image.loading='eager';return image.decode().catch(()=>{})}))`); const { contentSize } = await command('Page.getLayoutMetrics'); const width = await evaluate('innerWidth'), height = await evaluate('innerHeight'); const image = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, clip: { x: 0, y: full ? 0 : await evaluate('scrollY'), width, height: full ? Math.ceil(contentSize.height) : height, scale: 1 } }); writeFileSync(evidence + '/' + name + '.png', Buffer.from(image.data, 'base64')); }
  await command('Page.enable'); await command('Runtime.enable'); await command('Network.enable'); await command('Network.setBypassServiceWorker', { bypass: true });
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `window.__landing={cls:0};new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)__landing.cls+=e.value}).observe({type:'layout-shift',buffered:true});` });
  for (const [width, height] of [[1440,900], [1280,800], [1024,768], [768,1024], [430,932], [390,844], [375,812], [360,800]]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width <= 700 }); await navigate();
    await evaluate('Promise.all([...document.querySelectorAll("main img")].filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>i.decode().catch(()=>{})))');
    const view = await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};return {width:innerWidth,scroll:document.documentElement.scrollWidth,hero:rect(document.querySelector('section[aria-labelledby="hero-title"]')),title:rect(document.querySelector('h1')),photo:rect(document.querySelector('[class*="heroImage"]')),font:getComputedStyle(document.querySelector('h1')).fontFamily,categories:[...document.querySelectorAll('#categorias a[aria-label]')].map(rect),quick:[...document.querySelectorAll('nav[aria-label="Categorias de fornecedores"] a')].map(rect),invalid:document.querySelectorAll('a a,button button,form form,main main').length,unresolvedAnchors:[...document.querySelectorAll('a[href^="#"]')].map(a=>a.hash.slice(1)).filter(id=>!document.getElementById(id)),externalImages:[...document.images].filter(i=>new URL(i.currentSrc||i.src).origin!==location.origin).length,inputs:[...document.querySelectorAll('form[role=search] input')].map(rect),cls:__landing.cls,images:[...document.querySelectorAll('main img')].filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>({loaded:i.complete&&i.naturalWidth>0,src:i.currentSrc}))}})()`);
    views.push(view); await screenshot(width + 'x' + height); if (width === 1440 || width === 390) await screenshot(width + '-full', true);
    assert.ok(view.scroll <= width, 'no horizontal overflow ' + width); assert.equal(view.invalid, 0); assert.deepEqual(view.unresolvedAnchors, []); assert.equal(view.externalImages, 0); assert.ok(view.images.every(i => i.loaded)); assert.equal(view.categories.length, 6); assert.ok(view.categories.every(c => c.width >= 120 && c.height >= 90)); assert.ok(view.quick.every(c => c.height >= 44)); assert.ok(view.cls < .1, 'stable layout ' + width);
    await evaluate("document.getElementById('recursos').scrollIntoView({behavior:'instant'})"); await screenshot(width+'-resources');
    await evaluate("document.getElementById('como-funciona').scrollIntoView({behavior:'instant'})"); await screenshot(width+'-journeys');
  }
  await navigate(); await evaluate(`document.querySelector('a[aria-label="DecPro — início"]').click()`); await settle(); await wait('location.pathname==="/"'); checks.push('logo → /');
  for (const hash of ['categorias', 'como-funciona']) { await evaluate(`document.querySelector('header a[href="#${hash}"]').click()`); await settle(); await wait('location.hash==='+JSON.stringify('#'+hash)); checks.push('navbar → #' + hash); }
  for (const path of ['/entrar', '/cadastro']) { await navigate(); await evaluate(`document.querySelector('header a[href="${path}"]').click()`); await wait('location.pathname==='+JSON.stringify(path)); checks.push('header → ' + path); }
  await navigate(); await evaluate(`document.querySelector('header a[href="/"]').focus()`); await command('Input.dispatchKeyEvent', { type:'keyDown', key:'Tab', code:'Tab', windowsVirtualKeyCode:9 }); await command('Input.dispatchKeyEvent', { type:'keyUp', key:'Tab', code:'Tab', windowsVirtualKeyCode:9 }); assert.notEqual(await evaluate('getComputedStyle(document.activeElement).outlineStyle'), 'none'); checks.push('keyboard navigation has visible focus');
  await navigate(); await submit('Fotógrafos', 'Assis'); await wait('location.pathname==="/fotografos/assis-sp"&&document.body.innerText.includes("Fotografia Publicada")'); checks.push('service + unique city → real public regional RPC and provider');
  await navigate(); await submit('Foto e Vídeo', 'Assis - SP'); await wait('document.getElementById("resultados")&&document.body.innerText.includes("Fotografia Publicada")'); assert.equal(await evaluate('document.body.innerText.includes("Empresa Restrita")'), false); checks.push('grouped categories → same public source; marketplace-only profile excluded');
  await evaluate(`document.querySelector('#resultados a[href="/p/fotografia-publicada"]').click()`); await wait('location.pathname==="/p/fotografia-publicada"'); checks.push('real provider card → public profile');
  await navigate(); await submit('Fotógrafos', ''); await wait('document.querySelector("#landing-search-error")'); assert.match(await evaluate('document.querySelector("#landing-search-error").innerText'), /Informe a cidade/); checks.push('service only → clear city requirement, no false search');
  await navigate(); await submit('', 'Assis'); await wait('location.search.includes("city=Assis")&&document.body.innerText.includes("Escolha uma categoria abaixo")'); await evaluate(`document.querySelector('#categorias a[aria-label="Explorar Buffet"]').click()`); await wait('location.pathname==="/buffet/assis-sp"'); checks.push('city only → regional category destinations');
  await navigate(); await submit('Fotógrafos', 'Bom Jesus'); await wait('document.querySelector("#landing-search-error")'); assert.match(await evaluate('document.querySelector("#landing-search-error").innerText'), /UF/); checks.push('ambiguous city → UF required');
  await navigate(); await submit('Categoria inexistente', 'Assis'); await wait('document.querySelector("#landing-search-error")'); checks.push('unknown service → visible error');
  await navigate(); await evaluate(`document.querySelector('nav[aria-label="Categorias de fornecedores"] a').click()`); await wait('document.querySelector("input[name=service]").value==="Decoração"'); checks.push('quick category preselects real service');
  await navigate('/?service=Foto+e+V%C3%ADdeo&city=Palmital&state=SP'); await wait('document.querySelector("#resultados [role=status]")'); checks.push('empty public results → honest empty state');
  api.setMode('error'); await navigate('/?service=Foto+e+V%C3%ADdeo&city=Assis&state=SP'); await wait('document.querySelector("#resultados [role=alert]")'); checks.push('public RPC failure → visible retry state'); api.setMode('normal');
  await navigate(); await evaluate(`document.querySelector('a[href="/cliente/explorar?verified=on"]').click()`); await wait('location.pathname==="/entrar"'); checks.push('verified card → real verified-filter destination with login gate');
  await navigate(); await evaluate(`document.querySelector('#categorias a[href="/cliente/explorar"]').click()`); await wait('location.pathname==="/entrar"'); checks.push('Ver todas → existing login gate');
  await command('Network.setCookies', { cookies: fixtureCookies(api.customer, origin) }); await navigate('/'); await evaluate(`document.querySelector('#categorias a[href="/cliente/explorar"]').click()`); await wait('location.pathname==="/cliente/explorar"&&document.querySelector("h1")'); checks.push('Ver todas with client session → existing marketplace'); await command('Network.clearBrowserCookies');
  for (const width of [430,390,375,360]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true }); await navigate();
    await evaluate('document.querySelector("details summary").click()'); await wait('document.querySelector("details").open'); assert.equal(await evaluate('document.querySelector("details nav").getBoundingClientRect().right<=innerWidth'), true);
    await evaluate(`document.querySelector('details a[href="#categorias"]').click()`); await wait('location.hash==="#categorias"&&!document.querySelector("details").open');
    await evaluate('document.querySelector("details summary").click();document.querySelector("details summary").focus()'); await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await wait('!document.querySelector("details").open'); checks.push('mobile ' + width + ': menu, anchor, touch and Escape');
  }
  await navigate(); await evaluate(`document.querySelector('#como-funciona a[href="/cadastro"]').click()`); await wait('location.pathname==="/cadastro"'); checks.push('How it works CTA → existing registration');
  await navigate(); await evaluate(`document.querySelector('section[aria-labelledby="cta-title"] a[href="/cadastro/cliente"]').click()`); await wait('location.pathname==="/cadastro/cliente"'); checks.push('final client CTA ? existing client registration');
  await navigate(); await evaluate(`document.querySelector('section[aria-labelledby="cta-title"] a[href="/cadastro/decoradora"]').click()`); await wait('location.pathname==="/cadastro/decoradora"'); checks.push('professional CTA → existing registration');
  console.log('Existing landing and 8 viewports verified');
  // Every new resource link is exercised through the real login page.
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await navigate();
  const resourceLinks = await evaluate(`[...document.querySelectorAll('#recursos a[href^="/entrar?"]')].map(a=>({text:a.innerText,href:a.getAttribute('href')}))`);
  for (const link of resourceLinks) {
    await navigate(link.href);
    await wait('location.pathname==="/entrar"&&document.querySelector("input[name=next]")');
    assert.equal(await evaluate('document.querySelector("input[name=next]").value'), new URL(link.href,origin).searchParams.get('next'));
    checks.push('visitor resource: ' + link.text.replaceAll('\n',' ') + ' ? login with retained intention');
  }
  await navigate();
  await evaluate(`(()=>{const f=document.querySelector('form[aria-label="Encontrar profissionais no marketplace"]');const select=f.querySelector('[name=category]');select.value='fotografos';f.querySelector('[name=city]').value='Assis';f.querySelector('[name=state]').value='SP';f.requestSubmit()})()`);
  await wait('location.pathname==="/entrar"&&location.search.includes("next=")&&document.querySelector("input[name=next]")');
  assert.equal(await evaluate('document.querySelector("input[name=next]").value'), '/cliente/explorar/fotografos?city=Assis&state=SP');
  checks.push('resource search ? login retains actual category, city and UF');
  await navigate('/?service=Foto+e+V%C3%ADdeo&city=Assis&state=SP');
  await wait(`document.querySelector('[aria-label="Profissional publicado"]')`);
  assert.equal(await evaluate(`document.querySelector('[aria-label="Profissional publicado"]').innerText.includes("Fotografia Publicada")`),true);
  await evaluate(`document.querySelector('[aria-label="Profissional publicado"] a').click()`);
  await wait('location.pathname==="/p/fotografia-publicada"'); checks.push('resource real provider card ? public profile');
  await command('Network.setCookies', { cookies: fixtureCookies(api.customer, origin) });
  await navigate('/entrar?next='+encodeURIComponent('/cliente/explorar/fotografos?city=Assis&state=SP'), '/cliente/explorar/fotografos');
  await wait('location.pathname==="/cliente/explorar/fotografos"&&document.body.innerText.includes("Fotografia Publicada")');
  assert.equal(await evaluate('new URLSearchParams(location.search).get("city")'),'Assis');
  assert.equal(await evaluate('new URLSearchParams(location.search).get("state")'),'SP');
  checks.push('signed-in client ? actual filtered marketplace and real provider');
  console.log('All visitor resource links, search and real provider verified');
  const destinations=[...new Set(resourceLinks.map(link=>new URL(link.href,origin).searchParams.get('next')))];
  for (const destination of destinations) {
    await navigate('/entrar?next='+encodeURIComponent(destination), destination);
    await wait('location.pathname==='+JSON.stringify(destination)+'&&document.querySelector("h1")');
    assert.equal(await evaluate('document.body.innerText.includes("This page could not be found")'),false);
    checks.push('signed-in resource -> '+destination); console.log('Verified '+destination);
  }
  assert.deepEqual(errors, []);
  const report = { environment: 'Actual local Next/Chrome build. Supabase transport intercepted; real local public RPCs/RLS and synthetic auth. No remote writes or deployment.', views, checks, errors, requests: requests.filter(url => !url.includes('_next/static')), calls: api.calls };
  writeFileSync(evidence + '/report.json', JSON.stringify(report, null, 2)); console.log(JSON.stringify({ viewports: views.length, checks: checks.length, errors: errors.length }));
} catch (error) { writeFileSync(evidence + '/failure.json', JSON.stringify({ error: String(error), views, checks, errors, calls: api.calls }, null, 2)); throw error; }
finally { socket?.close(); chrome?.kill(); if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); else app.kill(); await api.close(); }
