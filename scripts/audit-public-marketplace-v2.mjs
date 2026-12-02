// Actual production Next/Chrome. Auth transport is synthetic; public RPC/RLS is real local PostgreSQL.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { challengeSecret } from './global-performance-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const phase='after';const evidence = 'docs/audits/decpro2-01/browser'; mkdirSync(evidence, { recursive: true });
const publicAssets=new Map();
const api = await landingAuditAPI({workspaceTables:true,publicAssets});
// Ephemeral QA records only, in isolated PostgreSQL; no seed or production write.
const assetName='60000000-0000-4000-8000-000000000001.optimized.webp';
const pictures=['photography','buffet','decoration','ceremony'];
const existing=(await api.db.query('select owner_user_id from provider_profiles where id=$1',[api.provider])).rows[0];
const providerIDs=[api.provider];
await api.db.query('update provider_profiles set cover_path=$2,description=$3 where id=$1',[api.provider,api.provider+'/'+assetName,'Fotografia para guardar cada detalhe da sua celebracao.']);
for(const [i,category] of ['buffet','decorator','photographer'].entries()){
 const id=(await api.db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,public_discovery,public_slug,description) values($1,$2,$3,$4,'Assis','SP',true,true,$5,$6) returning id",[existing.owner_user_id,category,'Pessoa QA '+i,'QA Empresa '+(i+1),'qa-empresa-'+(i+1),'Servicos para organizar e celebrar seu evento com cuidado.'])).rows[0].id;
 providerIDs.push(id);await api.db.query('update provider_profiles set cover_path=$2 where id=$1',[id,id+'/'+assetName]);
}
for(const [i,id] of providerIDs.entries())publicAssets.set(id+'/'+assetName,readFileSync('public/images/landing/'+pictures[i]+'.webp'));
for(let i=0;i<15;i++) await api.db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,description,city,state,active,public_discovery,public_slug,starting_price) values($1,'photographer',$2,$2,'Fotografia de casamento e retratos','Assis','SP',true,true,$3,$4)",[existing.owner_user_id,'V2 Estudio '+String(i).padStart(2,'0'),'v2-publico-'+i,(15-i)*100]);
 await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3141';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3141'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
let socket, chrome, currentURL = origin; const views = [], checks = [], errors = [], requests = [];
try {
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} if (i === 149) throw Error('Next did not start'); await new Promise(r => setTimeout(r, 100)); }
  const directory = mkdtempSync(join(tmpdir(), 'decpro-landing-'));
  chrome = spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--hide-scrollbars', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let port; for (let i = 0; i < 150; i++) { try { port = readFileSync(join(directory, 'DevToolsActivePort'), 'utf8').split('\n')[0]; break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); socket = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise((r, j) => { socket.onopen = r; socket.onerror = j; });
  let id = 0; const pending = new Map();
  socket.onmessage = event => {
    const m = JSON.parse(event.data);
    if (m.method === 'Page.frameNavigated' && !m.params.frame.parentId) currentURL=m.params.frame.url;
    if (m.method === 'Page.navigatedWithinDocument') currentURL=m.params.url;
    if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)+' at '+currentURL);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.description || a.value).join(' ')+' at '+currentURL);
    if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url);
    if(m.method==='Fetch.requestPaused'){const p=m.params,r=p.request;(async()=>{if(r.method==='OPTIONS'){await command('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:204,responseHeaders:[{name:'Access-Control-Allow-Origin',value:origin},{name:'Access-Control-Allow-Headers',value:'*'},{name:'Access-Control-Allow-Methods',value:'GET,POST,OPTIONS'}]});return;}const response=await fetch(apiOrigin+'/request',{method:'POST',body:JSON.stringify({url:r.url,method:r.method,authorization:r.headers.authorization||r.headers.Authorization,accept:r.headers.accept||r.headers.Accept,body:r.postData||null})});await command('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:response.status,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:origin}],body:Buffer.from(await response.text()).toString('base64')});})().catch(e=>errors.push(String(e)));return;}
    if (!m.id) return; const p = pending.get(m.id); if (!p) return; pending.delete(m.id); clearTimeout(p.timer); if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result);
  };
  const command = (method, params = {}) => new Promise((resolve, reject) => { const current = ++id, timer = setTimeout(() => reject(Error(method)), 30000); pending.set(current, { resolve, reject, timer }); socket.send(JSON.stringify({ id: current, method, params })); });
  const evaluate = async expression => { const r = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  async function wait(expression) { for (let i = 0; i < 300; i++) { if (await evaluate('Boolean(' + expression + ')')) return; await new Promise(r => setTimeout(r, 30)); } throw Error('Wait ' + expression + ' at ' + await evaluate('JSON.stringify({href:location.href,ready:document.readyState,title:document.title})')); }
  // Next prefetch and inbox polling need not be idle; wait for the document and
  // paint, then assert each destination's own content below.
  async function settle() { await wait("document.readyState==='complete'"); await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))'); }
  async function navigate(path = '/', expected = path.split('?')[0]) { await settle(); await command('Page.navigate', { url: origin + path }); await wait(`location.pathname===${JSON.stringify(expected)}&&document.readyState==='complete'`); await wait('document.querySelector("h1")'); await evaluate('document.fonts.ready'); await settle(); await wait(`Object.keys(document.querySelector('a[href="/"]')||document.querySelector('a')||{}).some(key=>key.startsWith('__reactProps'))`); }
  await command('Page.enable'); await command('Runtime.enable'); await command('Network.enable'); await command('Network.setBypassServiceWorker', { bypass: true });
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `history.scrollRestoration="manual";window.__landing={cls:0,lcp:0};new PerformanceObserver(list=>{for(const e of list.getEntries())__landing.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)__landing.cls+=e.value}).observe({type:'layout-shift',buffered:true});` });
  await command('Fetch.enable',{patterns:[{urlPattern:'*/rest/v1/*'},{urlPattern:'*/auth/v1/*'}]});
  await command('Page.addScriptToEvaluateOnNewDocument',{source:"window.WebSocket=class extends EventTarget{static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;readyState=3;constructor(){super()}send(){}close(){}}"});
  async function captureSection(selector, name) {
    await evaluate(`document.querySelector('${selector}').scrollIntoView({behavior:'instant',block:'start'})`);
    await evaluate(`Promise.all([...document.querySelectorAll('${selector} img')].map(image=>{image.loading='eager';return image.decode().catch(()=>{})})).then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))`);
    const clip=await evaluate(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()`);
    const image=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});
    writeFileSync(evidence+'/'+name+'.png',Buffer.from(image.data,'base64'));
  }

  const url='/buscar?q=V2&category=photographer&city=Assis&state=SP&sort=price_asc';
  for(const [width,height] of [[1440,900],[1024,768],[768,1024],[430,932],[390,844],[360,800]]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=700});await navigate(url);
    await wait('document.querySelectorAll("article").length===12');
    const data=await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth,status:document.querySelector("p[role=status]")?.textContent,first:document.querySelector("article h2")?.textContent,href:document.querySelector("a[rel=next]")?.getAttribute("href"),robots:document.querySelector("meta[name=robots]")?.content,canonical:document.querySelector("link[rel=canonical]")?.href})');
    assert.ok(data.scroll<=width);assert.match(data.status,/15 profissionais/);assert.equal(data.first,'V2 Estudio 14');assert.match(data.href,/sort=price_asc/);assert.match(data.robots,/noindex/);assert.match(data.canonical,/buscar$/);
    views.push(data);const screenshot=await command('Page.captureScreenshot',{format:'png'});writeFileSync(evidence+'/search-'+width+'.png',Buffer.from(screenshot.data,'base64'));if(width===1440)await captureSection('main','search-full-1440');
  }
  await navigate(url);await evaluate('document.querySelector("a[rel=next]").click()');await wait('location.search.includes("page=2")&&document.querySelectorAll("article").length===3');
  assert.equal(await evaluate('document.querySelector("article h2").textContent'),'V2 Estudio 02');checks.push('global price ordering and shared filters survive real Next pagination');
  await navigate('/buscar?q=inexistente-v2');assert.equal(await evaluate('document.body.innerText.includes("Nenhum profissional encontrado.")'),true);
  await navigate('/buscar?q=V2&page=999');assert.equal(await evaluate('document.body.innerText.includes("Esta página não tem resultados.")'),true);checks.push('truthful empty and out-of-range states');
  await navigate('/buscar');
  await evaluate('(()=>{const f=document.querySelector("form[role=search]");f.elements.q.value="fotografia";f.elements.category.value="photographer";f.elements.city.value="Assis";f.elements.state.value="SP";f.elements.sort.value="price_desc";f.requestSubmit()})()');
  await wait('location.search.includes("sort=price_desc")&&document.querySelectorAll("article").length>0');checks.push('real GET search combines service/category/city/UF/sort');
  await navigate('/p/v2-publico-14');assert.equal(await evaluate('document.querySelector("h1").textContent'),'V2 Estudio 14');assert.ok(await evaluate('!!document.querySelector("link[rel=canonical]")'));assert.equal(await evaluate('document.body.innerText.includes("11999999999")'),false);
   await evaluate('Array.from(document.querySelectorAll("main header a")).find(a=>a.getAttribute("href").startsWith("/entrar?next=")).click()');await wait('location.pathname==="/entrar"&&document.querySelector("input[name=email]")');assert.match(await evaluate('new URLSearchParams(location.search).get("next")'),/^\/cliente\/profissionais\/[0-9a-f-]{36}$/);checks.push('anonymous real profile and protected contact keep private phone hidden and preserve login intent');
   await navigate('/fotografos/assis-sp');assert.ok(await evaluate('Array.from(document.querySelectorAll("main a")).some(a=>a.getAttribute("href").startsWith("/buscar?"))'));checks.push('public regional SEO page offers refinements without login');
  api.setMode('legacy');await navigate('/buscar?q=V2');assert.ok(await evaluate('document.body.innerText.includes("temporariamente indisponíveis")'));assert.equal(await evaluate('document.querySelectorAll("article").length'),12);
  await navigate('/buscar?q=V2&sort=price_asc');assert.ok(await evaluate('document.body.innerText.includes("Esta ordenação está temporariamente indisponível")'));assert.equal(await evaluate('document.querySelectorAll("article").length'),0);api.setMode('normal');checks.push('legacy database retains existing search and explicitly denies unsupported sort');
   assert.deepEqual(errors,[]);writeFileSync(evidence+'/report.json',JSON.stringify({phase,views,checks,consoleErrors:errors.length,remoteChanges:false},null,2));if(existsSync(evidence+'/failure.json'))unlinkSync(evidence+'/failure.json');console.log(JSON.stringify({widths:views.length,checks:checks.length,consoleErrors:errors.length}));
}catch(error){writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),views,errors},null,2));throw error;}
finally{socket?.close();chrome?.kill();if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();await api.close();}
