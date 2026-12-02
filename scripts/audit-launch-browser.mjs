// Actual Next production server and Chrome; synthetic Auth transport and local SQL only.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn,spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,openSync,closeSync,existsSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {landingAuditAPI} from './landing-audit-fixture.mjs';
import {ub} from '../tests/macrophase-fixture.mjs';
import {categoryLoader} from './category-preview.mjs';
import {challengeSecret} from './global-performance-fixture.mjs';
const WebSocket=createRequire(import.meta.url)('next/dist/compiled/ws');
const phase='launch-readiness',evidence='docs/audits/decpro2-04/browser';mkdirSync(evidence,{recursive:true});
const publicAssets=new Map(),api=await landingAuditAPI({workspaceTables:true,publicAssets});
const image=await categoryLoader()('src/lib/workspace/images.ts').optimizeImage(readFileSync('public/images/landing/photography.webp'),'image/webp');
const filename='85000000-0000-4000-8000-000000000001.optimized.webp';
const providers=[{id:api.provider,slug:'fotografia-publicada'}];
for(let i=0;i<14;i++){const p=(await api.db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,description,city,state,active,public_discovery,public_slug) values($1,'photographer',$2,$2,'Fotografia de casamento QA','Assis','SP',true,true,$3) returning id",[ub,'Fornecedor Launch QA '+i,'launch-browser-qa-'+i])).rows[0];providers.push({...p,slug:'launch-browser-qa-'+i});}
for(const p of providers){await api.db.query('update provider_profiles set cover_path=$2 where id=$1',[p.id,p.id+'/'+filename]);publicAssets.set(p.id+'/'+filename,image.original);publicAssets.set(p.id+'/'+filename.replace('.optimized.','.thumb.'),image.thumbnail);}
const measures=[];
 await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3144';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3144'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, DECPRO_ENV:'development',DECPRO_SITE_URL:origin,NEXT_PUBLIC_SITE_URL:origin, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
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
  async function capture(name,width,height=900){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<700});await settle();
    const result=await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth,invalid:document.querySelectorAll("form form,a a,button button").length,overflow:[...document.querySelectorAll("main,section,fieldset,form,[role=tabpanel]")].filter(e=>e.checkVisibility()).filter(e=>e.getBoundingClientRect().right>innerWidth+2).map(e=>({tag:e.tagName,cls:e.className,width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,display:getComputedStyle(e).display,minWidth:getComputedStyle(e).minWidth,columns:getComputedStyle(e).gridTemplateColumns}))})');
    if(result.scroll>width){const shot=await command('Page.captureScreenshot',{format:'png'});writeFileSync(evidence+'/overflow.png',Buffer.from(shot.data,'base64'));}
    assert.ok(result.scroll<=width,JSON.stringify({name,...result}));assert.equal(result.invalid,0);delete result.overflow;views.push({name,...result});
    const shot=await command('Page.captureScreenshot',{format:'png'});writeFileSync(evidence+'/'+name+'-'+width+'.png',Buffer.from(shot.data,'base64'));
  }

  await command('Network.setCacheDisabled',{cacheDisabled:true});
  async function metrics(name){await settle();const value=await evaluate(`(()=>{const nav=performance.getEntriesByType('navigation')[0];return {ttfbMs:Math.round(nav.responseStart-nav.requestStart),domContentLoadedMs:Math.round(nav.domContentLoadedEventEnd),lcpMs:Math.round(window.__landing.lcp),cls:window.__landing.cls,loadedPublicImages:performance.getEntriesByType('resource').filter(r=>r.name.includes('/imagem/')).map(r=>({path:new URL(r.name).pathname,encodedBodyBytes:r.encodedBodySize}))}})()`);measures.push({name,width:await evaluate('innerWidth'),...value});}
  const home=await fetch(origin+'/');assert.equal(home.status,200);assert.match(home.headers.get('cache-control'),/no-store/);
  for(const width of [1440,1024,768,430,390,360]){
    await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
    await navigate('/');await wait('document.querySelector("link[rel=canonical]")');assert.equal(await evaluate('document.querySelector("link[rel=canonical]").href'),origin+'/');assert.ok(await evaluate(`document.querySelector('meta[property="og:image"]').content.includes('hero-bride.webp')`));await metrics('homepage');await capture('homepage',width);
    await navigate('/buscar?city=Assis&state=SP&category=photographer');await wait('document.querySelectorAll("main article").length===12');await metrics('search');await capture('search',width);
    assert.ok(await evaluate('Array.from(document.querySelectorAll("main article img")).every(image=>image.getAttribute("src").endsWith(".thumb.webp"))'));
    await navigate('/fotografos/assis-sp');await wait('document.querySelectorAll("main article").length===12');assert.equal(await evaluate('document.querySelector("link[rel=canonical]").href'),origin+'/fotografos/assis-sp');await metrics('region');await capture('region',width);
    await navigate('/p/fotografia-publicada');await wait(`document.querySelector('meta[property="og:title"]')`);await metrics('profile');await capture('profile',width);
    assert.equal(await evaluate(`document.querySelector('meta[name="twitter:card"]').content`),'summary_large_image');
  }
  checks.push('homepage, public filtered search, populated Assis page and public profile: metadata and layout in six widths');
  const profileSchemas=await evaluate(`Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(e=>JSON.parse(e.textContent))`);
  const graph=profileSchemas.flatMap(value=>value['@graph']||[value]);assert.ok(graph.some(value=>value['@type']==='LocalBusiness'));assert.ok(graph.some(value=>value['@type']==='BreadcrumbList'));assert.ok(!graph.some(value=>value.aggregateRating));
  await evaluate('document.body.tabIndex=-1;document.body.focus()');await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});assert.ok(await evaluate('document.activeElement.textContent.includes("Ir para o perfil")'));
  await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await wait('document.activeElement.id==="perfil-publico"');
  checks.push('keyboard Tab/Enter activates visible skip link and focuses the public profile');
  await navigate('/?city=Assis&state=SP');assert.ok(await evaluate('document.querySelector("meta[name=robots]").content.includes("noindex")'));assert.equal(await evaluate('document.querySelector("link[rel=canonical]").href'),origin+'/');
  await navigate('/fotografos/assis-sp?page=2');assert.ok(await evaluate('document.querySelector("meta[name=robots]").content.includes("noindex")'));await wait('document.querySelectorAll("main article").length===3');
  await navigate('/fotografos/cidade-sem-fornecedores-sp');assert.ok(await evaluate('document.querySelector("meta[name=robots]").content.includes("noindex")'));assert.equal(await evaluate('document.querySelectorAll("main article").length'),0);
  checks.push('homepage filter variants, extra regional pages and empty regions stay noindex with honest empty states');
  const sitemap=await (await fetch(origin+'/sitemap.xml')).text();assert.ok(sitemap.includes(origin+'/fotografos/assis-sp'));assert.ok(!sitemap.includes('cidade-sem-fornecedores'));assert.ok(!sitemap.includes('/daniel/olimbo@@/decpro22/'));
  const robots=await (await fetch(origin+'/robots.txt')).text();assert.ok(robots.includes('Disallow: /daniel/olimbo@@/decpro22'));assert.ok(robots.includes(origin+'/sitemap.xml'));
  const notFound=await fetch(origin+'/p/perfil-nao-publicado-qa',{headers:{'User-Agent':'Twitterbot'}});assert.ok([200,404].includes(notFound.status));assert.ok((await notFound.text()).includes('noindex'));
  // Next can send a 200 shell before notFound for JS-capable crawlers. Assert
  // the documented soft-404 boundary rather than disable streaming site-wide.
  const streamed=await fetch(origin+'/p/perfil-nao-publicado-qa',{headers:{'User-Agent':'Googlebot'}}),missingHtml=await streamed.text();assert.ok([200,404].includes(streamed.status));assert.ok(missingHtml.includes('noindex'));assert.ok(!missingHtml.includes('"@type":"LocalBusiness"'));
  const missingRoute=await fetch(origin+'/p/qa/rota-inexistente');assert.equal(missingRoute.status,404);
  assert.equal(api.calls.filter(call=>call.path.includes('/auth/v1/')).length,0);
  checks.push('sitemap includes real supply only; robots origin/admin path correct; unknown route returns HTTP 404, streamed missing profile stays noindex without business schema; public pages make no Auth calls');
  const before=api.calls.length;await navigate('/p/fotografia-publicada');const profileReads=api.calls.slice(before).filter(call=>call.path.endsWith('/decpro_public_profile')&&!call.prefetch&&call.route?.split('?')[0]==='/p/fotografia-publicada');assert.equal(profileReads.length,1);
  checks.push('one request-scoped public profile RPC serves both metadata and content without shared stale cache');
  const critical=await evaluate(`(()=>{const style=getComputedStyle(document.querySelector('h1'));return {foreground:style.color,background:getComputedStyle(document.body).backgroundColor}})()`);
  const match=s=>s.match(/[\d.]+/g).slice(0,3).map(Number),luminance=rgb=>rgb.map(c=>{const v=c/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0),lum=[luminance(match(critical.foreground)),luminance(match(critical.background))].sort((a,b)=>a-b),contrast=(lum[1]+.05)/(lum[0]+.05);assert.ok(contrast>=4.5);checks.push('sampled public heading/body-background contrast >=4.5; not an exhaustive accessibility certification');
  writeFileSync(evidence+'/metrics.json',JSON.stringify({environment:'local desktop Chrome/headless; no CPU/network throttle; cache disabled; 15 public providers',measures,contrast,notFound:{twitterbot:notFound.status,googlebot:streamed.status,unknownRoute:missingRoute.status,noindex:true},images:{originalBytes:image.original.length,thumbnailBytes:image.thumbnail.length},limitations:['Synthetic navigation samples, not field p75 Core Web Vitals','INP was not measured; keyboard interaction checked functionally','PGlite SQL, local HTTP transport and warm machine do not model deployment latency']},null,2)+'\n');
  assert.deepEqual(errors,[]);writeFileSync(evidence+'/report.json',JSON.stringify({phase,views,checks,consoleErrors:errors.length,remoteChanges:false,environment:'Actual production Next/Chrome and isolated PostgreSQL/RLS; synthetic Auth transport'},null,2));for(const file of ['failure.json','overflow.png'])if(existsSync(evidence+'/'+file))unlinkSync(evidence+'/'+file);console.log(JSON.stringify({widths:views.length,checks:checks.length,consoleErrors:errors.length}));
}catch(error){writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),views,errors,transportFailures:api.failures},null,2));throw error;}
finally{socket?.close();chrome?.kill();if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();await api.close();}


