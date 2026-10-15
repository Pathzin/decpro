import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPortalFixture } from './portal-hydration-fixture.mjs';

const cases = [
  ['/cliente', 'Início'], ['/cliente/explorar', 'Explorar'],
  ['/cliente/conversas', 'Conversas'], ['/cliente/planejamento', 'Planejamento'],
  ['/cliente/gastos', 'Gastos'], ['/cliente/favoritos', 'Favoritos'],
  ['/cliente/configuracoes', 'Configurações'], ['/cliente/explorar/fotografos', 'Explorar'],
  ['/cliente/fotografos', 'Explorar'], ['/cliente/categoria-futura', 'Explorar'],
  ['/cliente/profissionais/profissional', 'Explorar'], ['/cliente/comparar', 'Explorar'],
  ['/cliente/conversas/conversa', 'Conversas'], ['/cliente/planejamento/evento', 'Planejamento'],
  ['/cliente/gastos/contrato', 'Gastos'], ['/cliente/assistente', 'DecPro Assist'],
  ['/cliente/sites/evento/preview', 'Site do evento'], ['/cliente/propostas/proposta', 'Propostas'],
  ['/cliente/privacidade', 'Seus dados'],
];
const fixture = createPortalFixture();
await new Promise(resolve => fixture.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${fixture.address().port}`;
const directory = mkdtempSync(join(tmpdir(), 'decpro-portal-hydration-'));
const chrome = spawn(process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${directory}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  // Chrome chooses an unused port and writes it in this task's isolated profile.
  const { readFileSync } = await import('node:fs');
  let port;
  for (let n = 0; n < 100; n++) {
    try { port = readFileSync(join(directory, 'DevToolsActivePort'), 'utf8').split('\n')[0]; break; }
    catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  if (!port) throw Error('Chrome did not start');
  const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const exceptions = [];
  let loaded = 0;
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Page.loadEventFired') loaded++;
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text);
    if (!message.id) return;
    const request = pending.get(message.id); pending.delete(message.id);
    if (!request) return;
    clearTimeout(request.timer);
    if (message.error) request.reject(Error(message.error.message)); else request.resolve(message.result);
  };
  function command(method, params = {}) {
    return new Promise((resolve, reject) => {
      const request = ++id;
      const timer = setTimeout(() => { pending.delete(request); reject(Error('CDP timed out: ' + method)); }, 15000);
      pending.set(request, { resolve, reject, timer }); socket.send(JSON.stringify({ id: request, method, params }));
    });
  }
  async function evaluate(expression) {
    const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function loadPage(method, params = {}) {
    const previous = loaded;
    await command(method, params);
    for (let n = 0; n < 100; n++) {
      if (loaded > previous) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw Error('Page did not load');
  }
  async function snapshot() {
    return evaluate(`({pathname:location.pathname,issues:portalAudit.issues,initialActive:portalAudit.initialActive,active:[...document.querySelectorAll('nav')].map(nav=>[...nav.querySelectorAll('a[aria-current="page"]')].map(a=>a.title)),invalid:document.querySelectorAll('a a,button button,form form').length,chat:document.querySelector('.market_shell')?.dataset.chat,city:document.querySelector('[name=city]')?.value,state:document.querySelector('[name=state]')?.value,action:document.querySelector('.market_location')?.getAttribute('action'),links:[...document.querySelectorAll('nav:first-of-type a')].map(a=>a.getAttribute('href'))})`);
  }
  async function ready(expected) {
    for (let n = 0; n < 60; n++) {
      if (await evaluate(`typeof portalAudit !== 'undefined' && ${expected ? `document.querySelector('nav a[aria-current="page"]')?.title===${JSON.stringify(expected)}` : 'portalAudit.issues.length>0'}`)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw Error('Hydration did not settle: ' + JSON.stringify(exceptions));
  }
  function validate(value, label) {
    assert.equal(value.issues.length, 0, JSON.stringify(value.issues));
    assert.equal(value.invalid, 0);
    assert.deepEqual(value.active, [[label], [label], ["Início", "Explorar", "Planejamento", "Conversas"].includes(label) ? [label] : []]);
    assert.equal(value.action, value.pathname);
  }
  await command('Page.enable'); await command('Runtime.enable');
  await command('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Tokyo' });
  await loadPage('Page.navigate', { url: origin + '/cliente/explorar?legacy=1&ssr=/cliente' });
  await ready();
  const control = await evaluate('portalAudit.issues');
  assert.ok(control.some(issue => /hydration|hydrated/i.test(issue) && /aria-current/.test(issue)), 'Negative control must reproduce the reported mismatch');
  console.log('Negative control reproduced the aria-current hydration mismatch.');
  const checks = [];
  for (const [path, label] of cases) {
    // Deliberately disagree with the browser route and region at SSR time.
    await loadPage('Page.navigate', { url: origin + path + '?ssr=/cliente&ssrQuery=city%3DAssis%26state%3DSP&city=Palmital&state=PR' });
    await ready(label);
    let value = await snapshot(); validate(value, label);
    assert.equal(value.pathname, path);
    assert.equal(value.initialActive.length, 0);
    assert.equal(value.city, 'Palmital'); assert.equal(value.state, 'PR');
    assert.equal(value.chat === 'true', path === '/cliente/conversas/conversa');
    if (path === '/cliente/conversas/conversa') assert.ok(await evaluate(`document.querySelector('.market_bubble small').textContent.includes('07/10/2026, 09:00:00')`));
    checks.push({ path, mode: 'direct', active: label, hydrationWarnings: value.issues.length });
    await loadPage('Page.reload', { ignoreCache: true }); await ready(label);
    value = await snapshot(); validate(value, label); assert.equal(value.initialActive.length, 0);
    assert.equal(value.pathname, path);
    checks.push({ path, mode: 'refresh', active: label, hydrationWarnings: value.issues.length });
    console.log('Direct + refresh passed: ' + path);
  }
  for (const [path, label] of cases.filter(([path]) => (path === '/cliente' || path.split('/').length === 3) && !['/cliente/fotografos', '/cliente/categoria-futura', '/cliente/comparar'].includes(path))) {
    await evaluate(`document.querySelector('aside nav a[title=${JSON.stringify(label)}]').click()`);
    await ready(label);
    const value = await snapshot(); validate(value, label); assert.equal(value.pathname, path);
    assert.ok(value.links.every(href => href.includes('city=Palmital') && href.includes('state=PR')));
    checks.push({ path, mode: 'menu-click', active: label, hydrationWarnings: value.issues.length });
  }
  for (const [path, label] of cases.slice(0, 7)) {
    await evaluate(`document.querySelector('details').open=true;document.querySelector('details nav a[title=${JSON.stringify(label)}]').click()`);
    await ready(label);
    const value = await snapshot(); validate(value, label); assert.equal(value.pathname, path);
    checks.push({ path, mode: 'mobile-menu-click', active: label, hydrationWarnings: value.issues.length });
  }
  for (const [path, label] of cases.filter(([path])=>['/cliente','/cliente/explorar','/cliente/planejamento','/cliente/conversas'].includes(path))) {
    await evaluate("document.querySelector("+JSON.stringify(".market_primaryNav a[title="+JSON.stringify(label)+"]")+").click()");
    await ready(label);const value=await snapshot();validate(value,label);assert.equal(value.pathname,path);checks.push({path,mode:'quick-navigation',active:label,hydrationWarnings:value.issues.length});
  }
  // Internal navigation and browser history use the same pathname hook adapter.
  for (const [path, label] of cases.filter(([path]) => path.split('/').length > 3)) {
    await evaluate(`portalAudit.navigate(${JSON.stringify(path)})`); await ready(label);
    const value = await snapshot(); validate(value, label); assert.equal(value.pathname, path);
    checks.push({ path, mode: 'internal-navigation', active: label, hydrationWarnings: value.issues.length });
  }
  await evaluate('history.back()'); await ready('Site do evento');
  const previous = await snapshot(); validate(previous, 'Site do evento'); assert.equal(previous.pathname, '/cliente/sites/evento/preview');
  checks.push({ path: previous.pathname, mode: 'browser-back', active: 'Site do evento', hydrationWarnings: previous.issues.length });
  // The fullscreen mobile chat must fit after the new quick navigation hydrates.
  const { readdirSync } = await import('node:fs');
  const css = readdirSync('.next/static/chunks').filter(file=>file.endsWith('.css')).map(file=>readFileSync('.next/static/chunks/'+file,'utf8').replace(/\.portal-module__[\w-]+?__([\w-]+)/g,'.market_$1')).join('\n');
  for(const width of [430,390,375,360])for(const height of [800,420]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await loadPage('Page.navigate',{url:origin+'/cliente/conversas/conversa'});await ready('Conversas');
    await evaluate('(()=>{const style=document.createElement("style");style.textContent='+JSON.stringify(css)+';document.head.append(style)})()');
    const chat=await evaluate('(()=>{const form=document.querySelector(".market_composer"),box=form.getBoundingClientRect();return {top:box.top,bottom:box.bottom,width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,quickNav:getComputedStyle(document.querySelector(".market_primaryNav")).display,issues:portalAudit.issues}})()');
    assert.equal(chat.issues.length,0);assert.equal(chat.quickNav,'none');assert.ok(chat.top>=0&&chat.bottom<=height+1,JSON.stringify(chat));assert.ok(chat.scroll<=width,JSON.stringify(chat));
    await command('Page.captureScreenshot',{format:'png'}).then(result=>{const target=new URL('../docs/audits/global-responsive/',import.meta.url);mkdirSync(target,{recursive:true});writeFileSync(new URL('chat-hydrated-'+width+'x'+height+'.png',target),Buffer.from(result.data,'base64'))});
    checks.push({path:'/cliente/conversas/conversa',mode:'mobile-chat-viewport',width,height,hydrationWarnings:chat.issues.length,composerBottom:chat.bottom});
  }
  assert.equal(exceptions.length, 0, exceptions.join('\n'));
  const report = { runtime: 'Chrome + installed React 19.2.8 development hydrateRoot', scope: 'Actual PortalShell, CompareProvider, Brand, Icon and ChatWindow; Next routing/auth are test adapters. No authenticated Supabase session.', browserTimezone: 'Asia/Tokyo', negativeControlReproduced: true, serverAndInitialClientActive: [], checkedRoutes: cases.map(([path]) => path), checks };
  const evidence = new URL('../docs/audits/portal-hydration/', import.meta.url); mkdirSync(evidence, { recursive: true });
  writeFileSync(new URL('browser.json', evidence), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ negativeControlReproduced: true, routes: cases.length, checks: checks.length, hydrationWarnings: 0 }));
} finally {
  socket?.close(); chrome.kill(); fixture.close();
}
