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
const phase=process.argv.includes('--before')?'before':'after';const evidence = 'docs/audits/landing-depth/'+phase; mkdirSync(evidence, { recursive: true });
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
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3138';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3138'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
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
  for(const [width,height] of [[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[430,932],[390,844],[360,800]]){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=700});await navigate();
    await evaluate('Promise.all([...document.querySelectorAll("main img,footer img")].filter(e=>!e.closest("details:not([open])")).map(e=>{e.loading="eager";return e.decode()}))');
    await captureSection('footer','footer-'+width);await captureSection('#comecar','closing-'+width);
    if ([1440,768,390].includes(width)) {
      if (phase === 'after') for (const selector of ['#organizacao','#jornada-integrada','#boas-parcerias']) await captureSection(selector, selector.slice(1)+'-'+width);
      await evaluate('scrollTo(0,0)'); await settle();
      const viewport=await command('Page.captureScreenshot',{format:'png'});writeFileSync(evidence+'/viewport-'+width+'.png',Buffer.from(viewport.data,'base64'));
      if(width!==768){const full=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:await evaluate('({x:0,y:0,width:innerWidth,height:document.documentElement.scrollHeight,scale:1})')});writeFileSync(evidence+'/full-'+width+'.png',Buffer.from(full.data,'base64'));}
    }
    const metrics=await evaluate(`(()=>{const footer=document.querySelector('footer'),rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height,right:r.right}},links=[...footer.querySelectorAll('a')];const copy=footer.querySelector('small'),range=document.createRange();range.selectNodeContents(copy);return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,footer:rect(footer),links:links.map(a=>({href:a.getAttribute('href'),target:a.target,rel:a.rel,label:a.getAttribute('aria-label')})),controls:links.map(rect),main:[...document.querySelectorAll('main h1,main h2,main h3,main p,main a,main input,main select,main button,main img')].filter(e=>!e.closest('details:not([open])')).map(e=>({tag:e.tagName,text:e.textContent.trim(),href:e.getAttribute('href'),...rect(e)})),menu:[...footer.querySelectorAll('nav a')].map(rect),socials:[...footer.querySelectorAll('a[target=_blank]')].map(rect),copyrightLines:range.getClientRects().length,logoBackground:getComputedStyle(footer.querySelector('a')).backgroundColor,logo:rect(footer.querySelector('img')),invalid:footer.querySelectorAll('a a').length}})()`);
    metrics.sections=await evaluate(`([...document.querySelectorAll('main > section')].map(e=>({id:e.id||e.getAttribute('aria-labelledby'),height:e.getBoundingClientRect().height})))`);
    metrics.pageHeight=await evaluate('document.documentElement.scrollHeight');
    metrics.protected=await evaluate(`([...document.querySelectorAll('section[aria-labelledby="hero-title"] *,#fornecedores *')].filter(e=>['H1','H2','H3','P','A','IMG','INPUT','BUTTON'].includes(e.tagName)).map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,text:e.textContent,href:e.getAttribute('href'),x:r.x,y:r.y+scrollY,width:r.width,height:r.height}}))`);
    assert.ok(metrics.scrollWidth<=width,'no horizontal overflow');assert.equal(metrics.invalid,0);for(const control of metrics.controls){assert.ok(control.height>=44);assert.ok(control.x>=0&&control.right<=width);}
    if(phase==='after'){
      const before=JSON.parse(readFileSync('docs/audits/landing-depth/before/report.json','utf8')).views.find(v=>v.width===width);assert.deepEqual(metrics.links,before.links,'same destinations/target/rel/labels');assert.deepEqual(metrics.protected,before.protected,'hero and featured providers unchanged');
      assert.equal(metrics.logoBackground,'rgba(0, 0, 0, 0)');
      if(width>=1024){assert.ok(metrics.footer.height>=280&&metrics.footer.height<=320,'footer height '+metrics.footer.height);assert.equal(metrics.copyrightLines,1);for(const social of metrics.socials)assert.ok(social.width>=52&&social.width<=60);}
      assert.equal(metrics.sections.length,before.sections.length+3,'exactly three new sections');
      const content=await evaluate(`([...document.querySelectorAll('[data-landing-depth] h2,[data-landing-depth] h3,[data-landing-depth] p,[data-landing-depth] a')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,right:r.right,height:r.height,client:e.clientWidth,scroll:e.scrollWidth}}))`);
      for(const r of content){assert.ok(r.x>=0&&r.right<=width&&r.height>0,'new content visible');assert.ok(r.scroll<=r.client+1,'new text not clipped');}
      if(width>=1280)for(const section of metrics.sections.filter(e=>['organizacao','jornada-integrada','boas-parcerias'].includes(e.id)))assert.ok(section.height>=500&&section.height<=700,'section size '+section.id+': '+section.height);
    }
    views.push(metrics);
  }
  for(const hash of ['categorias','como-funciona']){await navigate();await evaluate(`document.querySelector('footer a[href="#${hash}"]').click()`);await wait('location.hash==='+JSON.stringify('#'+hash));if(hash!=='como-funciona')await wait(`document.getElementById('${hash}').closest('details').open`);}
  for(const path of ['/privacidade','/termos']){await navigate();await evaluate(`document.querySelector('footer a[href="${path}"]').click()`);await wait('location.pathname==='+JSON.stringify(path));}
  await navigate();await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await evaluate('document.querySelector("footer nav a").focus()');assert.notEqual(await evaluate('getComputedStyle(document.activeElement).outlineStyle'),'none');
  checks.push('all five internal footer links navigate; external configured URLs/target/rel unchanged; visible keyboard focus');
  if (phase === 'after') {
    const links=await evaluate(`([...document.querySelectorAll('[data-landing-depth] a')].map(a=>a.getAttribute('href')))`);
    assert.equal(links.length,9);
    for(const href of [...new Set(links)]){
      const url=new URL(href,origin);assert.ok(['/entrar','/cadastro/cliente','/cadastro/decoradora'].includes(url.pathname));
      await navigate(href);
      if(url.pathname==='/entrar'){assert.ok(await evaluate('!!document.querySelector("input[name=email]")&&!!document.querySelector("input[name=password]")'));assert.equal(await evaluate('new URLSearchParams(location.search).get("next")'),url.searchParams.get('next'));}
    }
    checks.push('all nine new section links reach existing login intentions or the correct client/professional registration');
  }
  assert.deepEqual(errors,[]);writeFileSync(evidence+'/report.json',JSON.stringify({phase,views,checks,errors},null,2));console.log(JSON.stringify({phase,widths:views.length,consoleErrors:errors.length}));
}catch(error){writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),views,errors},null,2));throw error;}
finally{socket?.close();chrome?.kill();if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();await api.close();}
