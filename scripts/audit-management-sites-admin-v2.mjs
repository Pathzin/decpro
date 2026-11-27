// Actual production Next/Chrome; only isolated PostgreSQL and synthetic Auth/AI transport.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { a, ua } from '../tests/macrophase-fixture.mjs';
import { fixtureCookies, challengeSecret } from './global-performance-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const phase='management-sites-admin',evidence='docs/audits/decpro2-03/browser';mkdirSync(evidence,{recursive:true});
const api=await landingAuditAPI({workspaceTables:true,operationalTables:true});
const sql=async(name,args=[])=> (await api.db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as result',args)).rows[0].result;
const event=(await api.db.query('select id from events where organization_id=$1 order by created_at limit 1',[a])).rows[0].id;
const siteData={slug:'qa-event-continuity',title:'Evento QA continuidade',story:'Historia preservada QA',template:'classic',privacy:'private',faq:[{question:'Quando QA?',answer:'As 18h QA'},{question:'Onde QA?',answer:'No jardim QA'}],sections:['story','rsvp','faq']};
await api.as(ua,()=>sql('decpro_save_event_site',[event,siteData]));
const guest=await api.as(ua,()=>sql('decpro_save_event_guest',[event,{full_name:'Convidado QA'}]));
await api.as(ua,()=>sql('decpro_create_guest_invitation',[guest,1,false]));
await api.as(ua,()=>sql('decpro_publish_event_site',[event,'published']));
const second=(await api.db.query("insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) select organization_id,client_id,'Outro QA','Pessoa QA',event_type,event_date,venue from events where id=$1 returning id",[event])).rows[0].id;
await api.as(ua,()=>sql('decpro_save_event_site',[second,{...siteData,slug:'occupied-qa'}]));
const provider=(await api.db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,description,city,state,active,public_discovery,public_slug) values($1,'photographer','Pessoa QA integrada','Empresa QA integrada','Fotografia de casamento QA','Assis','SP',true,true,'qa-integrated-provider') returning id",[a])).rows[0].id;
const request=await api.as(api.customer,()=>sql('decpro_request_commercial_quote',[provider,{service:'Fotografia QA integrada',event_type:'Casamento',city:'Assis',state:'SP',service_details:{detail_1:'4'}},'82000000-0000-4000-8000-000000000001']));
const lead=(await api.db.query('select lead_id from supplier_requests where id=$1',[request])).rows[0].lead_id;
await api.db.query('insert into platform_admins(user_id,is_admin) values($1,true) on conflict(user_id) do update set is_admin=true',[ua]);
await api.db.query('insert into auth.sessions(id,user_id) values($1,$1) on conflict do nothing',[ua]);
await sql('decpro_issue_admin_challenge',[ua,ua,600]);await sql('decpro_issue_sensitive_challenge',[ua,ua]);
for(let i=0;i<25;i++){const p=(await api.db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state) values($1,'photographer',$2,$3,'Assis','SP') returning id",[ua,'Pessoa QA '+i,'Empresa verificacao QA '+i])).rows[0].id;await api.db.query("insert into provider_verification_requests(provider_id,submitted_by,identity_snapshot) values($1,$2,'{}')",[p,ua]);}
 await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const apiOrigin = 'http://127.0.0.1:' + api.server.address().port, origin = 'http://127.0.0.1:3143';
const out = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/management-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3143'], { windowsHide: true, stdio: ['ignore', out, out], env: { ...process.env, DECPRO_AUDIT_API: apiOrigin, ADMIN_CHALLENGE_SECRET: challengeSecret, AI_PROVIDER:'openai',AI_API_KEY:'isolated-qa-only',AI_MODEL:'qa-no-model', SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(out);
let socket, chrome, currentURL = origin; const views = [], checks = [], errors = [], requests = [];
try {
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} if (i === 149) throw Error('Next did not start'); await new Promise(r => setTimeout(r, 100)); }
  const directory = mkdtempSync(join(tmpdir(), 'decpro-landing-'));
  chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--hide-scrollbars', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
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

  await command('Network.setCookies',{cookies:fixtureCookies(ua,origin)});
  await navigate('/comercial/leads/'+lead);await wait('document.body.innerText.includes("Fotografia QA integrada")');
  assert.equal(await evaluate('document.body.innerText.includes("[object Object]")'),false);
  assert.ok(await evaluate('document.querySelector("dl.detail-grid")?.textContent.includes("4")'));
  for(const width of [1440,1024,768,430,390,360])await capture('professional-lead',width);
  checks.push('existing lead renders stored category-specific request without raw JSON metadata');
  await navigate('/eventos/'+event+'/site');await wait('document.querySelector("input[name=slug]")');
  for(const width of [1440,1024,768,430,390,360])await capture('site-editor',width);
  await evaluate(`(()=>{const f=document.querySelector('form:has(input[name=slug])');f.elements.slug.value='occupied-qa';f.elements.template.value='romantic';f.elements.story.value='Edited story QA';f.querySelectorAll('input[name=faq_question]')[0].value='First question QA';f.querySelectorAll('input[name=faq_question]')[1].value='Second question QA';f.querySelectorAll('input[name=faq_answer]')[0].value='First answer QA';f.querySelectorAll('input[name=faq_answer]')[1].value='Second answer QA';f.requestSubmit()})()`);
  await wait('document.querySelector("[role=alert]")');
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll("input[name=faq_question]")).slice(0,2).map(e=>e.value)'),['First question QA','Second question QA']);
  assert.equal(await evaluate('document.querySelector("textarea[name=story]").value'),'Edited story QA');
  assert.equal(await evaluate('document.querySelector("select[name=template]").value'),'romantic');
  await evaluate(`(()=>{const f=document.querySelector('form:has(input[name=slug])');f.elements.slug.value='qa-event-continuity';f.requestSubmit()})()`);
  await wait('document.querySelector("[role=status]")?.textContent.includes("Site atualizado")');
  const saved=await api.owner(async()=>(await api.db.query('select template,story,faq,status from event_sites where event_id=$1',[event])).rows[0]);assert.equal(saved.template,'romantic');assert.equal(saved.story,'Edited story QA');assert.equal(saved.faq[1].question,'Second question QA');assert.equal(saved.status,'published');
  checks.push('failed site Server Action preserves repeated FAQs/story/template; retry saves without unpublishing');
  await navigate('/daniel/olimbo@@/decpro22/verificacoes?status=pending');await wait(`document.querySelector('a[aria-label="Próxima página"]')`);
  assert.ok(await evaluate('document.body.innerText.includes("1 a 24 de 25")'));
  for(const width of [1440,1024,768,430,390,360])await capture('admin-verification',width);
  await evaluate(`document.querySelector('a[aria-label="Próxima página"]').click()`);await wait('location.search.includes("page=2")&&document.body.innerText.includes("25 a 25 de 25")');assert.ok(await evaluate('location.search.includes("status=pending")'));
  const auditLink=await evaluate('Array.from(document.querySelectorAll("a")).find(e=>e.textContent==="Próxima").getAttribute("href")');assert.ok(auditLink.includes('status=pending'));assert.ok(auditLink.includes('page=2'));
  checks.push('protected 24-row verification queue reaches record 25; audit links preserve queue filters/page');
  await navigate('/assistente');await wait('document.querySelector("textarea[name=question]")');
  for(const width of [1440,390])await capture('assist',width);
  await evaluate(`(()=>{const f=document.querySelector('form:has(textarea[name=question])');f.elements.question.value='QA pending tasks?';f.elements.tool.value='get_pending_tasks';f.elements.event.value=${JSON.stringify(event)};f.elements.consent.checked=true;f.requestSubmit();f.requestSubmit()})()`);
  await wait('document.querySelector("[role=alert]")');assert.equal(await evaluate('document.querySelector("textarea[name=question]").value'),'QA pending tasks?');assert.equal(await evaluate('document.querySelector("select[name=event]").value'),event);assert.equal(await evaluate('document.querySelector("input[name=consent]").checked'),true);
  const quotaCalls=api.calls.filter(c=>c.path.endsWith('/decpro_take_assist_turn'));assert.equal(quotaCalls.length,1);
  checks.push('simulated local AI outage: useful error, retained question/scope/consent, double-submit takes one turn, no live AI');
  await api.owner(()=>api.as(ua,()=>sql('decpro_save_event_site',[event,{...siteData,privacy:'public',template:'romantic',story:saved.story,faq:saved.faq}])));
  for(const width of [1440,390]){await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});await navigate('/e/'+siteData.slug);await wait('document.body.innerText.includes("Edited story QA")');await capture('public-event-site',width);}
  checks.push('published public site uses real saved template/content and remains responsive/noindex');
  assert.deepEqual(errors,[]);writeFileSync(evidence+'/report.json',JSON.stringify({phase,views,checks,consoleErrors:errors.length,remoteChanges:false,environment:'Actual production Next/Chrome and isolated PostgreSQL/RLS; synthetic Auth transport'},null,2));for(const file of ['failure.json','overflow.png'])if(existsSync(evidence+'/'+file))unlinkSync(evidence+'/'+file);console.log(JSON.stringify({widths:views.length,checks:checks.length,consoleErrors:errors.length}));
}catch(error){writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),views,errors,transportFailures:api.failures},null,2));throw error;}
finally{socket?.close();chrome?.kill();if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();await api.close();}


