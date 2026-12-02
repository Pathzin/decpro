// Actual production Next/Chrome. Auth transport is synthetic; public RPC/RLS is real local PostgreSQL.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import {a,ua} from '../tests/macrophase-fixture.mjs';
import { fixtureCookies, challengeSecret } from './global-performance-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const phase='profiles-conversion';const evidence = 'docs/audits/decpro2-02/browser'; mkdirSync(evidence, { recursive: true });
const publicAssets=new Map();
const api = await landingAuditAPI({workspaceTables:true,publicAssets});
const provider=(await api.db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,description,city,state,active,public_discovery,public_slug,starting_price) values($1,'photographer','Pessoa QA','Servicos Publicados QA','Fotografia de casamento','Assis','SP',true,true,'servicos-publicados-qa',900) returning id",[a])).rows[0].id;
const packages=[{kind:'package',name:'Cerimonia QA',description:'Cobertura do evento',price:1200},{kind:'service',name:'Ensaio QA',description:'',price:null}];
await api.as(ua,()=>api.db.query('select decpro_save_public_services($1,$2,$3,$4)',[provider,JSON.stringify(packages),JSON.stringify({detail_1:'4'}),'photographer']));
for(let i=0;i<13;i++){const name='66000000-0000-4000-8000-'+String(i).padStart(12,'0')+'.optimized.webp';await api.db.query('insert into provider_portfolio(provider_id,image_path,caption,position) values($1,$2,$3,$4)',[provider,provider+'/'+name,'Trabalho QA '+i,i]);for(const asset of [name,name.replace('.optimized.','.thumb.')])publicAssets.set(provider+'/'+asset,readFileSync('public/images/landing/photography.webp'));}
 await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3142';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3142'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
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

  async function capture(name,width,height=900){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<700});await settle();
    const result=await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth,invalid:document.querySelectorAll("form form,a a,button button").length,overflow:[...document.querySelectorAll("main,section,fieldset,form,[role=tabpanel]")].filter(e=>e.checkVisibility()).filter(e=>e.getBoundingClientRect().right>innerWidth+2).map(e=>({tag:e.tagName,cls:e.className,width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,display:getComputedStyle(e).display,minWidth:getComputedStyle(e).minWidth,columns:getComputedStyle(e).gridTemplateColumns}))})');
    if(result.scroll>width){const shot=await command('Page.captureScreenshot',{format:'png'});writeFileSync(evidence+'/overflow.png',Buffer.from(shot.data,'base64'));}
    assert.ok(result.scroll<=width,JSON.stringify({name,...result}));assert.equal(result.invalid,0);delete result.overflow;views.push({name,...result});
    const shot=await command('Page.captureScreenshot',{format:'png'});writeFileSync(evidence+'/'+name+'-'+width+'.png',Buffer.from(shot.data,'base64'));
  }
  for(const width of [1440,1024,768,430,390,360]){
    await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});await navigate('/p/servicos-publicados-qa');
    assert.ok(await evaluate('document.body.innerText.includes("Cerimonia QA")'));assert.equal(await evaluate('document.querySelectorAll("figure").length'),12);await capture('public-profile',width);
  }
  await captureSection('main','public-profile-full');
  await evaluate('document.querySelector("a[rel=next]").click()');await wait('location.search.includes("page=2")&&document.querySelectorAll("figure").length===1');
  assert.ok(await evaluate('document.querySelector("meta[name=robots]").content.includes("noindex")'));checks.push('real public packages/category fields/prices, thumbnail gallery and portfolio pagination');
  await evaluate('Array.from(document.querySelectorAll("a")).find(a=>a.textContent==="Solicitar orçamento").click()');await wait('location.pathname==="/entrar"&&document.querySelector("input[name=email]")');
  const next=await evaluate('new URLSearchParams(location.search).get("next")');assert.equal(next,'/cliente/profissionais/'+provider+'/solicitar-orcamento');
  const signup=await evaluate('Array.from(document.querySelectorAll("a")).find(a=>a.textContent==="Criar conta gratuita").getAttribute("href")');assert.equal(new URL(signup,origin).searchParams.get('next'),next);
  await navigate(signup);assert.equal(await evaluate('document.querySelector("input[name=next]").value'),next);
  await command('Network.setCookies',{cookies:fixtureCookies(api.customer,origin)});await navigate(next);
  await evaluate('(()=>{const f=document.querySelector("form:has(input[name=request_key])");f.elements.service.value="Pedido QA do navegador";f.elements.event_type.value=f.elements.event_type.options[1].value;f.requestSubmit();f.requestSubmit()})()');
  await wait('location.pathname==="/cliente/solicitacoes"&&document.body.innerText.includes("Pedido QA do navegador")');
  const saved=await api.owner(async()=>{const rows=(await api.db.query('select id,lead_id from supplier_requests where provider_id=$1 and client_user_id=$2',[provider,api.customer])).rows;assert.equal(rows.length,1);return rows[0];});
  checks.push('quote intent survives anonymous login boundary; real Server Action submits once and redirects to owned request status');
  for(const width of [1440,1024,768,430,390,360])await capture('client-requests',width);
  await evaluate('Array.from(document.querySelectorAll("main article a")).find(a=>a.textContent==="Conversar").click()');await wait('location.pathname.startsWith("/cliente/conversas/")');checks.push('request opens its existing participant-guarded conversation');
  const linked=await api.owner(async()=>{
    const key=n=>'77000000-0000-4000-8000-'+String(n).padStart(12,'0');let quote,contract;
    await api.as(ua,async()=>{quote=(await api.db.query('select decpro_create_proposal($1,$2,$3) id',[a,saved.lead_id,key(1)])).rows[0].id;await api.db.query('select decpro_save_category_proposal($1,$2,1,$3)',[a,quote,JSON.stringify({title:'Proposta QA navegador',expires_on:'2035-12-01',discount:'0',suggested_deposit:'0',items:[{description:'Fotografia',quantity:'1',unit_price:'1200',discount:'0'}],service_details:{}})]);await api.db.query('select decpro_send_proposal($1,$2,1)',[a,quote]);});
    await api.as(api.customer,()=>api.db.query("select decpro_respond_proposal($1,1,'accepted')",[quote]));
    await api.as(ua,async()=>{contract=(await api.db.query('select decpro_create_managed_contract($1,$2,$3,$4) id',[a,JSON.stringify({title:'Contrato QA navegador',deposit_type:'fixed',deposit_value:'0',final_due_date:'2035-11-01',payment_model:'single'}),key(2),quote])).rows[0].id;});
    return {quote,contract};
  });
  await navigate('/cliente/solicitacoes');assert.ok(await evaluate('Array.from(document.querySelectorAll("main a")).some(a=>a.getAttribute("href")==="/cliente/gastos/'+linked.contract+'")'));
  await navigate('/cliente/propostas/'+linked.quote);assert.ok(await evaluate('document.body.innerText.includes("Ver contrato e pagamentos")'));assert.equal(await evaluate('document.body.innerText.includes("Contrato pendente")'),false);
  await evaluate('Array.from(document.querySelectorAll("main a")).find(a=>a.textContent.includes("Ver contrato e pagamentos")).click()');await wait('location.pathname==="/cliente/gastos/'+linked.contract+'"&&document.body.innerText.includes("Proposta QA navegador")&&document.body.innerText.includes("Documento e assinatura")');checks.push('accepted proposal/request reuse the existing contract and its immutable accepted proposal snapshot instead of showing pending');
  await navigate('/cliente');assert.ok(await evaluate('document.body.innerText.includes("Solicitações enviadas")'));checks.push('existing dashboard includes real recent requests without replacing planning or financial panels');
  await command('Network.setCookies',{cookies:fixtureCookies(ua,origin)});await navigate('/perfil-publico');await wait('document.querySelector("#public-offerings-editor-title")');
  for(const width of [1440,390]){await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});await evaluate('document.querySelector("#public-offerings-editor-title").scrollIntoView({behavior:"instant",block:"start"})');await capture('services-editor',width);}
  await evaluate('document.querySelector("#public-offerings-editor-title").closest("section").querySelector("fieldset input").focus()');await command('Input.insertText',{text:' atualizado'});
  await evaluate('document.querySelector("#public-offerings-editor-title").closest("section").querySelector("form").requestSubmit()');await wait('document.body.innerText.includes("Serviços públicos atualizados.")');
  const published=await api.owner(async()=>(await api.db.query('select public_offerings from provider_profiles where id=$1',[provider])).rows[0].public_offerings);assert.ok(published[0].name.includes('atualizado'));checks.push('owner edits public services through real React/Server Action and authorized RPC');
  assert.deepEqual(errors,[]);writeFileSync(evidence+'/report.json',JSON.stringify({phase,views,checks,consoleErrors:errors.length,remoteChanges:false,environment:'Actual production Next/Chrome and isolated PostgreSQL/RLS; synthetic Auth transport'},null,2));for(const file of ['failure.json','overflow.png'])if(existsSync(evidence+'/'+file))unlinkSync(evidence+'/'+file);console.log(JSON.stringify({widths:views.length,checks:checks.length,consoleErrors:errors.length}));
}catch(error){writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),views,errors,transportFailures:api.failures},null,2));throw error;}
finally{socket?.close();chrome?.kill();if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();await api.close();}

