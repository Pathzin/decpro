// Actual production Next/Chrome. Auth transport is synthetic; public RPC/RLS is real local PostgreSQL.
import {randomUUID} from 'node:crypto';
import {a,ua} from '../tests/macrophase-fixture.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { fixtureCookies, challengeSecret } from './global-performance-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const evidence = 'docs/audits/macro-evolution'; mkdirSync(evidence, { recursive: true });
const api = await landingAuditAPI({workspaceTables:true}); const raw=async(name,args=[])=> (await api.db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result;
const provider=(await api.db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'photographer','Rafael Oliveira','Estúdio de Histórias Macro','Assis','SP',true,true) returning id",[a])).rows[0].id;
await api.db.query('insert into platform_admins(user_id,is_admin) values($1,true) on conflict(user_id) do update set is_admin=true',[ua]);
await api.db.query('select public.decpro_issue_admin_challenge($1,$1,600)',[ua]);
const linkedClient=(await api.db.query('select id from clients where linked_user_id=$1 limit 1',[api.customer])).rows[0].id;
const lead=await api.as(ua,()=>raw('decpro_save_lead',[a,{title:'Cobertura de casamento',client:{id:linkedClient},provider_id:provider}]));
const quote=await api.as(ua,()=>raw('decpro_create_proposal',[a,lead,randomUUID()]));
await api.as(ua,()=>raw('decpro_save_and_send_proposal',[a,quote,1,{title:'Cobertura de casamento',description:'Cerimônia e recepção, com entrega digital.',items:[{description:'Cobertura fotográfica de 8 horas',quantity:1,unit_price:3500,discount:0}]}]));
await api.as(api.customer,()=>raw('decpro_respond_proposal',[quote,1,'accepted']));
const contract=await api.as(ua,()=>raw('decpro_create_managed_contract',[a,{title:'Cobertura',deposit_type:'fixed',deposit_value:0,payment_model:'single',final_due_date:'2035-11-01',activate:false},randomUUID(),quote]));
const doc=await api.as(ua,()=>raw('decpro_contract_document',[contract]));await api.as(ua,()=>raw('decpro_contract_signature_action',[contract,'send',doc.hash,true]));
const draft=await api.as(ua,()=>raw('decpro_create_proposal',[a,lead,randomUUID()]));
const physicalQuote=await api.as(ua,()=>raw('decpro_create_proposal',[a,lead,randomUUID()]));
await api.as(ua,()=>raw('decpro_save_and_send_proposal',[a,physicalQuote,1,{title:'Contrato físico auditado',items:[{description:'Cobertura física',quantity:1,unit_price:500}]}]));
await api.as(api.customer,()=>raw('decpro_respond_proposal',[physicalQuote,1,'accepted']));
const physicalContract=await api.as(ua,()=>raw('decpro_create_managed_contract',[a,{title:'Contrato físico',deposit_type:'fixed',deposit_value:0,payment_model:'single',final_due_date:'2035-11-01',activate:false},randomUUID(),physicalQuote]));
const thread=await api.as(api.customer,()=>raw('decpro_start_site_support',[randomUUID(),{event_type:'Casamento',city:'Assis',hosts:'Ana e João'}]));
const conversation=await api.as(api.customer,()=>raw('decpro_start_conversation',[provider]));
await api.as(ua,()=>raw('decpro_send_message',[conversation,'Olá! Vamos planejar a cobertura do seu evento.']));
await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3123';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3123'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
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
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `window.__landing={cls:0};new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)__landing.cls+=e.value}).observe({type:'layout-shift',buffered:true});` });
  await command('Fetch.enable',{patterns:[{urlPattern:'*/rest/v1/*'},{urlPattern:'*/auth/v1/*'}]});
  await command('Page.addScriptToEvaluateOnNewDocument',{source:"window.WebSocket=class extends EventTarget{static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;readyState=3;constructor(){super()}send(){}close(){}}"});
  async function captureSection(selector, name) {
    await evaluate(`document.querySelector('${selector}').scrollIntoView({behavior:'instant',block:'start'})`);
    await evaluate(`Promise.all([...document.querySelectorAll('${selector} img')].map(image=>{image.loading='eager';return image.decode().catch(()=>{})})).then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))`);
    const clip=await evaluate(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()`);
    const image=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip});
    writeFileSync(evidence+'/'+name+'.png',Buffer.from(image.data,'base64'));
  }

  async function identity(id){await command('Network.clearBrowserCookies');if(id)await command('Network.setCookies',{cookies:fixtureCookies(id,origin)});}
  async function view(label,path,width,height,actor){await identity(actor);await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<=768});await command('Emulation.setTouchEmulationEnabled',{enabled:width<=768,maxTouchPoints:1});await navigate(path);await evaluate("scrollTo({top:0,left:0,behavior:'instant'})");await new Promise(r=>setTimeout(r,160));const state=await evaluate(`(()=>{const links=[...document.querySelectorAll('.mobile-quick-grid a')];return {path:location.pathname,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,invalidNesting:document.querySelectorAll('a a,button button,form form').length,shortcuts:links.map(a=>({href:a.getAttribute('href'),text:a.innerText,height:a.getBoundingClientRect().height})),header:document.querySelector('.mobile-portal-header')?getComputedStyle(document.querySelector('.mobile-portal-header')).display:null}})()`);views.push({label,...state});assert.ok(state.scrollWidth<=width,label+' overflow '+state.scrollWidth);assert.equal(state.invalidNesting,0,label);if(width<=768&&['client','professional','admin'].includes(label)){assert.ok(state.shortcuts.length>=6);assert.ok(state.shortcuts.length<=10);for(const item of state.shortcuts)assert.ok(item.height>=110);}if(width>=1024&&state.header)assert.equal(state.header,'none');await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}).then(image=>writeFileSync(evidence+'/'+label+'-'+width+'.png',Buffer.from(image.data,'base64')));}
  for(const [width,height] of [[1920,1080],[1440,900],[1280,800],[1024,768],[768,1024],[430,932],[390,844],[375,812],[360,800]]){
   await view('landing','/',width,height);await captureSection('footer','footer-'+width);const footer=await evaluate('document.querySelector("footer").getBoundingClientRect().height');views.push({label:'footer',width,height:footer});if(width>=1024)assert.ok(footer>=320&&footer<=400,'footer height '+footer);
   await view('client','/cliente',width,height,api.customer);
   await view('professional','/dashboard',width,height,ua);
   await view('admin','/daniel/olimbo@@/decpro22/empresas',width,height,ua);
  }
  for(const category of ['photographer','buffet','florist','ceremonial','furniture_rental']){
   await api.owner(()=>api.db.query('update provider_profiles set category_id=$1 where id=$2',[category,provider]));
   await view('category-'+category,'/dashboard',390,844,ua);
   const shortcuts=await evaluate('[...document.querySelectorAll(".mobile-quick-grid a")].map(a=>a.getAttribute("href"))');
   assert.equal(shortcuts.includes('/acervo'),category==='furniture_rental');
   assert.equal(shortcuts.includes('/profissional/planejamento'),category==='ceremonial');
  }
  await api.owner(()=>api.db.query("update provider_profiles set category_id='photographer' where id=$1",[provider]));
  checks.push('actual mobile photography, buffet, florist, planner and furniture-rental dashboards filter shortcuts by the stored category');
  await identity();await navigate('/');await command('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await captureSection('main','landing-full-1440');
  await view('client-menu','/cliente',390,844,api.customer);await evaluate('document.querySelector(".mobile-portal-header details").open=true');await command('Page.captureScreenshot',{format:'png'}).then(image=>writeFileSync(evidence+'/client-menu-390.png',Buffer.from(image.data,'base64')));
  await evaluate("[...document.querySelectorAll('.mobile-portal-header nav a')].find(a=>a.pathname==='/cliente/planejamento').click()");await wait('location.pathname==="/cliente/planejamento"');checks.push('mobile menu destination navigates through the actual Next router');
  await view('client-internal','/cliente/planejamento',390,844,api.customer);
  await view('proposal-editor','/comercial/propostas/'+draft,390,844,ua);assert.ok(await evaluate('document.body.innerText.includes("Salvar e enviar proposta")'));
  await view('professional-quotes','/comercial/propostas',390,844,ua);
  await view('professional-messages','/conversas/'+conversation,390,844,ua);
  await evaluate('document.querySelector("textarea").focus()');
  await command('Emulation.setDeviceMetricsOverride',{width:390,height:480,deviceScaleFactor:1,mobile:true});
  await new Promise(r=>setTimeout(r,200));
  const composerBottom=await evaluate('document.querySelector("textarea").closest("form").getBoundingClientRect().bottom');
  assert.ok(composerBottom<=481,'composer visible with simulated keyboard: '+composerBottom);
  await command('Page.captureScreenshot',{format:'png'}).then(image=>writeFileSync(evidence+'/chat-keyboard-390.png',Buffer.from(image.data,'base64')));
  checks.push('chat composer remains visible with a reduced mobile viewport simulating the keyboard');
  await view('contract','/cliente/gastos/'+contract,390,844,api.customer);assert.ok(await evaluate('document.body.innerText.includes("Li e concordo")'));
  await evaluate("document.querySelector('input[name=confirm]').click();document.querySelector('input[name=operation][value=sign]').form.requestSubmit()");await wait('document.body.innerText.includes("aguardando revisão profissional")');checks.push('customer signed the real frozen contract through the actual Server Action');
  const printURL=origin+'/contratos/'+contract+'/imprimir';
  const denied=await fetch(printURL,{headers:{Cookie:fixtureCookies('20000000-0000-4000-8000-000000000002',origin).map(c=>c.name+'='+c.value).join('; ')}});assert.equal(denied.status,403);
  await api.owner(()=>api.db.query("update clients set full_name='MUTABLE NAME MUST NOT APPEAR' where id=$1",[linkedClient]));
  await api.owner(()=>api.db.query("update provider_profiles set professional_name='MUTABLE PROFESSIONAL MUST NOT APPEAR' where id=$1",[provider]));
  await command('Page.navigate',{url:printURL});await wait('location.pathname.endsWith("/imprimir")&&document.readyState==="complete"&&document.querySelector("h1")');
  assert.ok(await evaluate('document.body.innerText.includes("Cobertura fotográfica de 8 horas")'));
  assert.equal(await evaluate('document.body.innerText.includes("MUTABLE NAME MUST NOT APPEAR")'),false);
  assert.equal(await evaluate('document.body.innerText.includes("MUTABLE PROFESSIONAL MUST NOT APPEAR")'),false);
  assert.ok(await evaluate(`document.body.innerText.includes(${JSON.stringify(doc.hash)})`));
  const pdf=await command('Page.printToPDF',{printBackground:true,preferCSSPageSize:true});writeFileSync(evidence+'/contract-print.pdf',Buffer.from(pdf.data,'base64'));
  checks.push('print route serves the actual frozen contract as A4 PDF and denies another organization');
  await view('physical-signature','/contratos/'+physicalContract,390,844,ua);
  await evaluate(`(()=>{const name=document.querySelector('input[name=signer_name]');name.closest('details').open=true;name.value='Ana Silva';const form=name.form;form.querySelector('input[name=date]').value='2026-01-01';form.querySelector('input[name=confirm]').click();form.requestSubmit();})()`);
  await wait('document.body.innerText.includes("Ana Silva")&&document.body.innerText.includes("aguardando revisão profissional")');
  const physicalEvidence=await api.owner(()=>api.db.query('select signer_name,signer_user_id,recorded_by from contract_signatures where contract_id=$1',[physicalContract]));
  assert.deepEqual(physicalEvidence.rows,[{signer_name:'Ana Silva',signer_user_id:null,recorded_by:ua}]);
  checks.push('physical signature Server Action records signer name/date and actual recorder without inventing signer_user_id');
  await view('support-types','/cliente/sites',360,800,api.customer);
  assert.equal(await evaluate('document.querySelector("input[value=Debutante]")?.closest("label").innerText'),'15 anos');
  await view('support-inbox','/cliente/conversas',390,844,api.customer);
  assert.ok(await evaluate('document.body.innerText.includes("Atendimento DecPro")'));
  checks.push('support entry is reachable from messages and event choices come from the canonical catalog');
  await view('support-chat','/cliente/sites/atendimento/'+thread,390,844,api.customer);
  await view('admin-sites','/daniel/olimbo@@/decpro22/sites',390,844,ua);
  await view('login','/entrar',1440,900);await view('login','/entrar',390,844);await view('registration','/cadastro',1440,900);await view('registration','/cadastro',360,800);
  assert.deepEqual(errors,[]);
  writeFileSync(evidence+'/report.json',JSON.stringify({environment:'Production Next + Chrome, responsive/touch emulation. Synthetic Auth transport and real isolated PostgreSQL/RPC/RLS. No remote Supabase access or deployment.',views,checks,errors,calls:api.calls},null,2));
  if(existsSync(evidence+'/failure.json'))unlinkSync(evidence+'/failure.json');
  console.log(JSON.stringify({views:views.length,checks:checks.length,errors:errors.length}));
}catch(error){writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),views,checks,errors,calls:api.calls.slice(-30)},null,2));throw error;}
finally{socket?.close();chrome?.kill();if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();await api.close();}
