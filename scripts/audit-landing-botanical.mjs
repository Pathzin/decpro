// Actual production Next/Chrome. Auth transport is synthetic; public RPC/RLS is real local PostgreSQL.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { challengeSecret } from './global-performance-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const phase=process.argv.includes('--before')?'before':'after';const evidence = 'docs/audits/landing-botanical/'+phase; mkdirSync(evidence, { recursive: true });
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
 await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3120';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3120'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
let socket, chrome, currentURL = origin; const views = [], checks = [], errors = [], requests = [];
try {
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} if (i === 149) throw Error('Next did not start'); await new Promise(r => setTimeout(r, 100)); }
  const directory = mkdtempSync(join(tmpdir(), 'decpro-landing-'));
  chrome = spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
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
  for (const [width,height] of [[1920,1080],[1440,900],[768,1024],[390,844],[360,800]]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=700});
    await navigate();
    await evaluate('scrollTo(0,0);document.querySelector("section[aria-labelledby=hero-title] img").decode()');
    await evaluate('new Promise(resolve=>setTimeout(resolve,150))');
    await evaluate('document.querySelector("#recursos").scrollIntoView({behavior:"instant",block:"start"})');
    const metrics=await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right}};return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,invalidNesting:document.querySelectorAll('a a,button button,form form').length,resources:rect(document.querySelector('#recursos')),controls:[...document.querySelectorAll('#recursos input,#recursos select,#recursos button')].map(rect),tiles:[...document.querySelectorAll('nav[aria-label="Ferramentas do seu evento"] a')].map(e=>({text:e.innerText,...rect(e)})),missingAnchors:[...document.querySelectorAll('a[href^="#"],footer a[href^="/#"]')].filter(a=>!document.getElementById(a.hash.slice(1))).map(a=>a.hash)}})()`);
    assert.ok(metrics.scrollWidth<=width,'no page overflow '+width);
    assert.equal(metrics.invalidNesting,0);
    assert.deepEqual(metrics.missingAnchors,[]);
    for(const item of [...metrics.controls,...metrics.tiles]){assert.ok(item.x>=0&&item.right<=width,'no clipped interactive element '+width);assert.ok(item.height>=44,'touch area '+width);}
    metrics.featured=await evaluate(`(()=>{const root=document.querySelector('#fornecedores'),cards=[...root.querySelectorAll('article')];return {count:cards.length,cards:cards.map(c=>{const r=c.getBoundingClientRect();return {x:r.x,width:r.width,y:r.y,right:r.right}}),links:[...root.querySelectorAll('a')].map(a=>a.getAttribute('href')),steps:[...document.querySelectorAll('#como-funciona li h3')].map(e=>e.textContent),footerHeight:document.querySelector('footer').getBoundingClientRect().height,footerBackground:getComputedStyle(document.querySelector('footer')).backgroundColor,cls:__landing.cls,lcp:__landing.lcp}})()`);
    assert.equal(metrics.featured.count,4);assert.deepEqual(metrics.featured.steps,['Pesquise','Compare','Contrate','Celebre']);assert.equal(metrics.featured.footerBackground,'rgb(75, 48, 35)');
    if(width>1100){assert.equal(new Set(metrics.featured.cards.map(c=>c.y)).size,1);assert.ok(metrics.featured.footerHeight>=250&&metrics.featured.footerHeight<=340);}
    if(width<=700){assert.equal(new Set(metrics.featured.cards.map(c=>c.y)).size,4);assert.ok(await evaluate('document.querySelector("#how-title").innerText.includes("em quatro passos")'));}
    for(const card of metrics.featured.cards)assert.ok(card.x>=0&&card.right<=width);
    assert.equal(metrics.tiles.length,6);assert.ok(metrics.tiles[1].text.startsWith('Convidados'));
    const order=await evaluate("[...document.querySelectorAll('main>section')].map(s=>s.id||s.getAttribute('aria-labelledby'))");assert.deepEqual(order,['hero-title','ecossistema','fornecedores','como-funciona','por-que-decpro','recursos','comecar']);assert.equal(await evaluate("document.querySelectorAll('h1').length"),1);assert.equal(await evaluate("document.querySelector('#recursos').nextElementSibling.id"),'comecar');
    await evaluate("Promise.all([...document.querySelectorAll('main img,footer img')].filter(img=>!img.closest('details:not([open])')).map(img=>{img.loading='eager';return img.decode()}))");
    assert.equal(await evaluate("[...document.querySelectorAll('main img,footer img')].filter(img=>!img.closest('details:not([open])')).some(img=>!img.naturalWidth)"),false);
    for(const [selector,label] of [['section[aria-labelledby=hero-title]','hero'],['#ecossistema','features'],['#fornecedores','providers'],['#como-funciona','how'],['#por-que-decpro','why'],['#recursos','clients'],['#comecar','closing']])await captureSection(selector,label+'-'+width);
    const layout=await command('Page.getLayoutMetrics');await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:layout.cssContentSize.width,height:layout.cssContentSize.height,scale:1}}).then(img=>writeFileSync(evidence+'/full-'+width+'.png',Buffer.from(img.data,'base64')));
    await captureSection('footer','footer-'+width);
    metrics.content=await evaluate(`[...document.querySelectorAll('main h1,main h2,main h3,main p,main a,main input,main select,main button,main img,footer')].filter(e=>!e.closest('details:not([open])')).map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,text:e.textContent.trim().replace(/\\s+/g,' '),href:e.getAttribute('href'),name:e.getAttribute('name'),x:r.x,y:r.y+scrollY,width:r.width,height:r.height}})`);
    if(phase==='after'){
      metrics.botanicals=await evaluate(`[...document.querySelectorAll('[data-landing-botanical]')].map(e=>({placement:e.dataset.landingBotanical,hidden:e.getAttribute('aria-hidden'),position:getComputedStyle(e).position,pointer:getComputedStyle(e).pointerEvents,z:getComputedStyle(e).zIndex,branches:[...e.children].filter(b=>getComputedStyle(b).display!=='none').map(b=>({image:getComputedStyle(b).backgroundImage,repeat:getComputedStyle(b).backgroundRepeat,opacity:getComputedStyle(b).opacity}))}))`);
      const count=metrics.botanicals.reduce((n,e)=>n+e.branches.length,0);assert.equal(count,width>1100?8:width>700?5:2);
      for(const layer of metrics.botanicals){assert.equal(layer.hidden,'true');assert.equal(layer.pointer,'none');assert.equal(layer.position,'absolute');for(const b of layer.branches){assert.ok(b.image.includes('landing-golden-vine-transparent.webp'));assert.equal(b.repeat,'no-repeat');}}
      const previous=JSON.parse(readFileSync('docs/audits/landing-botanical/before/report.json','utf8')).views.find(v=>v.width===width);
      assert.deepEqual(metrics.content,previous.content,'unchanged content and positions at '+width);
      await evaluate(`document.querySelectorAll('[data-landing-botanical]').forEach(e=>e.style.visibility='hidden')`);
      await captureSection('#fornecedores','providers-without-art-'+width);
      await evaluate(`document.querySelectorAll('[data-landing-botanical]').forEach(e=>e.style.visibility='')`);
    }
    views.push(metrics);
  }
  if(phase==='after'){
    for(const path of ['/entrar','/cadastro']){await navigate(path);assert.equal(await evaluate('document.querySelectorAll("[data-landing-botanical]").length'),0);}
    checks.push('ornaments only on landing; outside login and registration');
  }
  assert.deepEqual(errors,[]);
  writeFileSync(evidence+'/report.json',JSON.stringify({phase,views,checks,errors,requests:requests.filter(url=>url.includes('branding'))},null,2));
  console.log(JSON.stringify({phase,viewports:views.length,errors:errors.length}));
}catch(error){writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),views,errors},null,2));throw error;}
finally{socket?.close();chrome?.kill();if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();await api.close();}
