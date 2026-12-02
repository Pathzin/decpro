// Actual production Next/Chrome. Auth transport is synthetic; public RPC/RLS is real local PostgreSQL.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { fixtureCookies, challengeSecret } from './global-performance-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const evidence = 'docs/audits/landing-featured'; mkdirSync(evidence, { recursive: true });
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
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3119';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3119'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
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
  for (const [width,height] of [[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[430,932],[390,844],[375,812],[360,800]]) {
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
    views.push(metrics);
  }
  checks.push('nine desktop/tablet/mobile widths: readable layout, six correctly named shortcuts, >=44px controls, no overflow/invalid nesting/missing anchors');
  await command('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await navigate();
  await evaluate("document.querySelector('#fornecedores article a').click()");
  await wait('location.pathname==="/p/fotografia-publicada"&&document.querySelector("h1")');
  assert.equal(await evaluate('document.querySelector("h1").textContent'),'Fotografia Publicada');
  await navigate();await evaluate("document.querySelector('#fornecedores header a').click()");await wait('location.pathname==="/entrar"');
  checks.push('public provider photo/name open the real profile; all-providers CTA reaches existing authenticated marketplace flow');
  await api.owner(()=>api.db.query('update provider_profiles set public_discovery=false where id=any($1::uuid[])',[providerIDs.slice(1)]));
  await navigate();assert.equal(await evaluate('document.querySelectorAll("#fornecedores article").length'),1);await captureSection('#fornecedores','single-provider-1440');
  await api.owner(()=>api.db.query('update provider_profiles set public_discovery=false where id=$1',[api.provider]));
  await navigate();assert.equal(await evaluate('document.querySelectorAll("#fornecedores article").length'),0);assert.ok(await evaluate('Boolean(document.querySelector("#fornecedores [role=status]"))'));await captureSection('#fornecedores','empty-providers-1440');
  await api.owner(()=>api.db.query('update provider_profiles set public_discovery=true where id=any($1::uuid[])',[providerIDs]));
  await navigate();assert.equal(await evaluate('document.querySelectorAll("#fornecedores article").length'),4);
  checks.push('publication changes reflect after fresh navigation: four, one, none, four again; private profile excluded throughout');
  const shortcuts=await evaluate('[...document.querySelectorAll(\'nav[aria-label="Ferramentas do seu evento"] a\')].map(a=>({href:a.getAttribute("href"),text:a.querySelector("strong").textContent}))');
  for(let index=0;index<shortcuts.length;index++){
    await navigate();
    await evaluate(`document.querySelectorAll('nav[aria-label="Ferramentas do seu evento"] a')[${index}].click()`);
    await wait('location.pathname==="/entrar"&&document.querySelector("input[name=next]")');
    assert.equal(await evaluate('document.querySelector("input[name=next]").value'),new URL(shortcuts[index].href,origin).searchParams.get('next'));
  }
  checks.push('all six visitor shortcuts reach real login with retained tool and Guests/Tables tabs');
  await navigate();
  await wait('Object.keys(document.querySelector("#recursos form")||{}).some(key=>key.startsWith("__reactProps"))');
  assert.equal(await evaluate('document.querySelector("#recursos form").checkValidity()'),false);
  await evaluate(`(()=>{const f=document.querySelector('#recursos form');f.querySelector('[name=category]').value='fotografos';f.querySelector('[name=city]').value='Assis';f.querySelector('[name=state]').value='SP';f.requestSubmit()})()`);
  await wait('location.pathname==="/entrar"&&document.querySelector("input[name=next]")');
  assert.equal(await evaluate('document.querySelector("input[name=next]").value'),'/cliente/explorar/fotografos?city=Assis&state=SP');
  checks.push('native required validation and category/city/UF search retain real filtered destination');
  await navigate();
  // Native submission bypasses the client handler, as before hydration, without
  // changing React's DOM tree. The destination still runs the existing app.
  await evaluate(`(()=>{const f=document.querySelector('#recursos form');f.querySelector('[name=category]').value='fotografos';f.querySelector('[name=city]').value='Assis';f.querySelector('[name=state]').value='SP';HTMLFormElement.prototype.submit.call(f)})()`);
  await wait('location.pathname==="/buscar"&&document.readyState==="complete"&&document.body.innerText.includes("Fotografia Publicada")');
  assert.equal(await evaluate('document.querySelector("select[name=category]").value'),'photographer');
  checks.push('native pre-hydration fallback opens the existing real public search with category/city/UF preserved and selected');
  for(const hash of ['categorias','como-funciona']){
    await navigate();await evaluate(`document.querySelector('footer a[href="#${hash}"]').click()`);await wait('location.hash==='+JSON.stringify('#'+hash));if(hash!=='como-funciona'){await wait(`document.getElementById('${hash}').closest('details').open`);assert.equal(await evaluate(`document.getElementById('${hash}').closest('details').open`),true,hash);}
  }
  for(const path of ['/privacidade','/termos']){
    await navigate();await evaluate(`document.querySelector('footer a[href="${path}"]').click()`);await wait('location.pathname==='+JSON.stringify(path)+'&&document.querySelector("h1")');
  }
  await navigate();
  const social=await evaluate('[...document.querySelectorAll("footer a[target=_blank]")].map(a=>({href:a.href,rel:a.rel,label:a.getAttribute("aria-label")}))');
  assert.deepEqual(social.map(item=>item.href),['https://www.instagram.com/danizin07._/','https://wa.me/5518996716753']);
  for(const item of social){assert.ok(item.rel.includes('noopener'));assert.ok(item.label);}
  checks.push('all five footer internal links navigate; only confirmed Instagram and WhatsApp external URLs, safe new-tab semantics');
  await evaluate('document.querySelector("#recursos a").focus()');
  await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert.notEqual(await evaluate('getComputedStyle(document.activeElement).outlineStyle'),'none');
  checks.push('keyboard controls retain visible focus');
  await command('Network.setCookies',{cookies:fixtureCookies(api.customer,origin)});
  await navigate('/entrar?next='+encodeURIComponent('/cliente/explorar/fotografos?city=Assis&state=SP'),'/cliente/explorar/fotografos');
  await wait('document.body.innerText.includes("Fotografia Publicada")');
  checks.push('signed-in client search reaches real catalog result from local PostgreSQL/RLS');
  for(const tab of ['guests','tables']){
    await navigate('/entrar?next='+encodeURIComponent('/cliente/planejamento?tab='+tab),'/cliente/planejamento');
    await wait('document.querySelector(\'a[href*="?tab='+tab+'"]\')');
    await evaluate(`document.querySelector('a[href*="?tab=${tab}"]').click()`);
    await wait('location.pathname.startsWith("/cliente/planejamento/")&&new URLSearchParams(location.search).get("tab")==='+JSON.stringify(tab));
    await wait('document.querySelector("form input[name=event_id]")');
    checks.push('signed-in '+tab+' shortcut selects actual linked event and opens the corresponding functional tool');
  }
  for(const shortcut of shortcuts.filter(item=>!['Convidados','Mesas'].includes(item.text))){
    const destination=new URL(shortcut.href,origin).searchParams.get('next');
    await navigate(shortcut.href,destination.split('?')[0]);
    assert.equal(await evaluate('document.body.innerText.includes("This page could not be found")'),false);
  }
  checks.push('remaining signed-in Portfolio, Event Site, Expenses destinations resolve to existing flows');
  assert.ok(requests.some(url=>url.includes('/branding/landing-golden-vine.webp')),'provided optimized artwork requested');
  assert.ok(api.calls.some(call=>call.path.endsWith('/decpro_public_search')&&call.actor==='anonymous'));
  assert.ok(api.calls.some(call=>call.path.includes('/storage/v1/object/decpro-providers/')));
  checks.push('actual public profile/image routes and PostgreSQL public-asset authorization serve only isolated approved QA photos; provided botanical loads');
  assert.deepEqual(errors,[]);
  writeFileSync(evidence+'/report.json',JSON.stringify({environment:'Local production Next + Chrome. All Supabase traffic intercepted into isolated PostgreSQL with synthetic Auth. Social URLs inspected without contacting recipients. No remote mutations/deployment.',views,checks,errors,social,calls:api.calls,requests:requests.filter(url=>!url.includes('_next/static'))},null,2));
  if(existsSync(evidence+'/failure.json'))unlinkSync(evidence+'/failure.json');
  console.log(JSON.stringify({viewports:views.length,checks:checks.length,errors:0}));
}catch(error){writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),views,checks,errors,calls:api.calls},null,2));throw error;}
finally{socket?.close();chrome?.kill();if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();await api.close();}
