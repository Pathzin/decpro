import {readFileSync,existsSync} from './source-files.mjs';
﻿// Browser evidence for real components using isolated, read-only fixtures.
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {categoryLoader} from './category-preview.mjs';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readdirSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {responsiveInteractiveMarkup,responsiveInteractiveBrowser} from './responsive-interactive-fixture.mjs';
import {fixture} from '../tests/macrophase-fixture.mjs';
import {renderClientPortal,portalPreviewKinds} from './client-portal-preview.mjs';
import {renderMacrophase,macrophaseKinds} from './macrophase-preview.mjs';
import {renderPlanningPreview} from './planning-preview.mjs';
import {renderCommercialPreview,commercialPreviewKinds} from './commercial-preview.mjs';
import {renderContractPreview} from './contract-preview.mjs';
import {renderFinal,finalKinds} from './final-preview.mjs';
import {renderWizardPreview} from './event-wizard-preview.mjs';
import {renderTrustPreview} from './trust-preview.mjs';
import {renderPreview} from '../tests/ui.test.mjs';
import {renderAdminPreview} from '../tests/admin.test.mjs';

const app=process.env.AUDIT_ORIGIN||'http://127.0.0.1:3110';
const evidence='docs/audits/global-responsive';mkdirSync(evidence,{recursive:true});
const requested=process.env.AUDIT_NAMES?.split(',');
const previousReport=requested&&existsSync(evidence+'/report.json')?JSON.parse(readFileSync(evidence+'/report.json','utf8')):null;
const widths=[1440,1280,1024,768,412,390,375,360];
const {db}=await fixture();const catalog=(await db.query('select * from provider_categories where active order by sort_order,id')).rows;await db.close();
const root=await(await fetch(app)).text(),fonts=root.match(/<html[^>]*class="([^"]+)"/)?.[1]||'';
const css=readdirSync('.next/static/chunks').filter(file=>file.endsWith('.css')).map(file=>readFileSync('.next/static/chunks/'+file,'utf8').replace(/\.([a-zA-Z][\w-]*)-module__[\w-]+?__([\w-]+)/g,(whole,module,cls)=>module.startsWith('google_')||module.startsWith('rufina_')?whole:'.'+module.replace('category-discovery','category')+'_'+cls)).join('\n');
const pages=new Map();
for(const kind of portalPreviewKinds)pages.set('client_'+kind,await renderClientPortal(kind,catalog));
pages.set('client_all_providers',await renderClientPortal('explore',catalog,{search:{tab:'profissionais'}}));
for(const kind of macrophaseKinds)pages.set('operations_'+kind,await renderMacrophase(kind));
for(const kind of ['checklist','timeline','day','guests','groups','tables','suppliers','templates','comments','expanded','provider','followups'])pages.set('planning_'+kind,await renderPlanningPreview(kind));
for(const kind of commercialPreviewKinds)pages.set('crm_'+kind,await renderCommercialPreview(kind));
for(const kind of ['new','professional_expanded','customer','expenses'])pages.set('contract_'+kind,await renderContractPreview(kind));
for(const kind of finalKinds)pages.set('final_'+kind,await renderFinal(kind));
for(const step of [0,1,2,3,4,5])pages.set('wizard_'+step,renderWizardPreview(step));
for(const kind of ['profile','calendar','settings_expanded'])pages.set('trust_'+kind,await renderTrustPreview(kind));
for(const resource of ['clients','events','inventory_items','suppliers','transactions','appointments'])pages.set('workspace_'+resource,await renderPreview(resource));
pages.set('admin',renderAdminPreview());
const styles=prefix=>({__esModule:true,default:new Proxy({},{get:(_,key)=>prefix+'_'+key})});
const workspace={fullName:'Mariana da Silva',organization:{id:'organization-fixture',name:'Ateliê de Eventos',status:'active'}};
const event={id:'event-fixture',name:'Casamento de Ana e Pedro',principal_name:'Ana & Pedro',event_date:'2035-11-15',venue:'Jardim das Flores',event_type:'Casamento'};
const query=new Proxy({},{get(_,key){if(key==='then')return resolve=>resolve({data:[event],count:3,error:null});return()=>query;}});
workspace.supabase={from:()=>query,rpc:async()=>({data:{unread:2,followups:3},error:null})};
const appLoader=categoryLoader({
 '@/lib/workspace/access':{requireActiveWorkspace:async()=>workspace},
 '@/lib/workspace/queries':{imageUrl:async()=>null},
 '@/lib/contracts/data':{receivables:async()=>({received_period:5000,receivable:12000,overdue:1400,next_due:'2035-11-15',pending_confirmation:2})},
 '@/lib/marketplace/provider-access':{providerIdentity:async()=>workspace},
 '@/lib/supabase/browser':{browserClient:()=>({})},
 '@/lib/marketplace/data':{money:value=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value),date:value=>value||'',rpc:async()=>({overdue_tasks:2,events_pending:3,upcoming:[{id:'task',title:'Confirmar montagem',due_date:'2035-11-10',event_id:event.id}],next_event:{...event,summary:{progress:65}},appointments:[],followups:{today:2,overdue:1,upcoming:4}})},
 './planning.module.css':styles('planning'),
 './plans.module.css':styles('plans'),
 '@/lib/subscription':{requirePendingWorkspace:async()=>({...workspace,organization:{...workspace.organization,status:'pending'}}),readSubscription:async()=>({plan:null,paymentStatus:'unpaid'}),workspaceWhatsapp:()=>null},
 './portal.module.css':styles('portal'),
 '@/components/marketplace/portal.module.css':styles('portal'),
 '@/components/commercial/commercial.module.css':styles('commercial'),
 'next/navigation':{usePathname:()=>'/cliente/conversas/fixture',useSearchParams:()=>new URLSearchParams(),useRouter:()=>({replace(){},refresh(){}})}
});
async function settle(element){if(!React.isValidElement(element))return element;if(typeof element.type==='function'&&element.type.constructor.name==='AsyncFunction')return settle(await element.type(element.props));if(element.props.children!==undefined)return React.cloneElement(element,{},...(await Promise.all(React.Children.toArray(element.props.children).map(settle))));return element;}
pages.set('workspace_dashboard',renderToStaticMarkup(await settle(await appLoader('src/app/dashboard/page.tsx').default())));
pages.set('professional_shell',renderToStaticMarkup(await appLoader('src/app/profissional/layout.tsx').default({children:React.createElement('section',null,React.createElement('h1',null,'Seu espaço profissional'),React.createElement('p',null,'Conversas, planejamento e perfil público em um só lugar.'))})));
 pages.set('workspace_plans',renderToStaticMarkup(await appLoader('src/app/planos/page.tsx').default()));
pages.set('client_chat',renderToStaticMarkup(React.createElement(appLoader('src/components/marketplace/portal-shell.tsx').PortalShell,{name:'Cliente DecPro',city:'Assis',state:'SP'},React.createElement(appLoader('src/components/marketplace/chat-window.tsx').ChatWindow,{id:'conversation-fixture',name:'Histórias em Imagens',userId:'client-fixture',initial:[{id:'message',sender_user_id:'client-fixture',content:'Podemos combinar os horários da cerimônia e os detalhes do evento?',created_at:'2026-10-12T12:00:00Z',read_at:null}]}))));

const publicPages={landing:'/',login:'/entrar',signup:'/cadastro',signup_client:'/cadastro/cliente',signup_staff:'/cadastro/decoradora',plans:'/planos'};
console.log('Rendered '+pages.size+' isolated component views.');
const server=createServer(async(req,res)=>{try{
 if(req.url==='/interactive.js'){res.setHeader('Content-Type','text/javascript');res.end(responsiveInteractiveBrowser);return;}
 if(req.url==='/audit.css'){res.setHeader('Content-Type','text/css');res.end(css);return;}
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/cliente/explorar/fotografos'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="pt-BR" class="'+fonts+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/audit.css"></head><body>'+await renderClientPortal('category',catalog,{search:Object.fromEntries(u.searchParams)})+'</body></html>');return;}
 if(u.pathname==='/interactive'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="pt-BR" class="'+fonts+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/audit.css"></head><body><div id="root">'+responsiveInteractiveMarkup(Object.fromEntries(u.searchParams))+'</div><script src="/interactive.js"></script></body></html>');return;}
 if(u.pathname.startsWith('/audit/')){const name=u.pathname.slice(7);res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="pt-BR" class="'+fonts+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/audit.css"></head><body>'+pages.get(name)+'</body></html>');return;}
 const r=await fetch(app+req.url);res.statusCode=r.status;res.setHeader('Content-Type',r.headers.get('content-type')||'application/octet-stream');res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){res.statusCode=500;res.end(e.stack);}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
const profile=mkdtempSync(join(tmpdir(),'decpro-global-responsive-'));
const chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--no-first-run','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;const results=[],issues=[],interactions=[],browserErrors=[];
try{
 let port;for(let n=0;n<100;n++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break}catch{await new Promise(r=>setTimeout(r,100))}}
 if(!port)throw Error('Chrome startup failed');const tabs=await(await fetch('http://127.0.0.1:'+port+'/json')).json();socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j});
 let id=0,loaded=0;const pending=new Map();socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Page.loadEventFired')loaded++;if(m.method==='Runtime.exceptionThrown')browserErrors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.id){const p=pending.get(m.id);if(!p)return;clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result)}};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const request=++id,timer=setTimeout(()=>reject(Error('CDP '+method+' timed out')),20000);pending.set(request,{resolve,reject,timer});socket.send(JSON.stringify({id:request,method,params}))});
 const evaluate=async expression=>{const r=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 const navigate=async path=>{const before=loaded;await command('Page.navigate',{url:origin+path});for(let n=0;n<100&&before===loaded;n++)await new Promise(r=>setTimeout(r,50));await evaluate('document.fonts.ready');};
 const screenshot=async(name,width,full=false)=>{const {contentSize}=await command('Page.getLayoutMetrics');const r=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:full,...(full?{clip:{x:0,y:0,width,height:Math.ceil(contentSize.height),scale:1}}:{})});writeFileSync(evidence+'/'+name+'-'+width+'.png',Buffer.from(r.data,'base64'));};
 await command('Page.enable');await command('Runtime.enable');
 await command('Page.addScriptToEvaluateOnNewDocument',{source:`window.responsivePerformance={lcp:null,cls:0};new PerformanceObserver(list=>{for(const entry of list.getEntries())window.responsivePerformance.lcp=entry.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)window.responsivePerformance.cls+=entry.value}).observe({type:'layout-shift',buffered:true});`});
 const selected=['client_home','client_explore','client_all_providers','client_chat','workspace_dashboard','workspace_plans','professional_shell','admin','workspace_inventory_items','workspace_events','wizard_1','wizard_3','crm_pipeline','crm_leads','crm_proposal_tenant','planning_guests','planning_checklist','operations_scanner','operations_loads','operations_rsvp','operations_site_classic'];
 const routes=[...Object.entries(publicPages),...[...pages.keys()].map(name=>[name,'/audit/'+name])];
 for(const [name,path] of (process.env.AUDIT_INTERACTIVE_ONLY?[]:routes.filter(([name])=>!requested||requested.includes(name))))for(const width of widths){
  await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<700});await navigate(path);
  const value=await evaluate(`(()=>{
   const shown=e=>e.checkVisibility?e.checkVisibility({contentVisibilityAuto:true,visibilityProperty:true}):!!e.offsetWidth;
   const scrollContainer=e=>{for(let p=e.parentElement;p;p=p.parentElement){if(['auto','scroll'].includes(getComputedStyle(p).overflowX))return p}return null};
   const title=document.querySelector('h1')||document.querySelector('h2');
   const headings=[...document.querySelectorAll('h1,h2,h3')].filter(shown);
   const overflow=headings.filter(e=>e.scrollWidth>e.clientWidth+2&&!scrollContainer(e)).map(e=>e.textContent);
   const controls=[...document.querySelectorAll('input:not([type=hidden]),select,textarea,button,summary')].filter(shown);
   const outside=controls.filter(e=>{const b=e.getBoundingClientRect();return (b.right>innerWidth+2||b.left<0)&&!scrollContainer(e)}).map(e=>({tag:e.tagName,text:e.textContent,class:e.className}));
   return {width:innerWidth,scroll:document.documentElement.scrollWidth,text:document.body.innerText.length,title:title?.textContent,titleFont:title?getComputedStyle(title).fontFamily:null,titleSize:title?getComputedStyle(title).fontSize:null,overflow,outside,invalid:document.querySelectorAll('a a,button button,form form').length,previewColumns:[...document.querySelectorAll('.provider-preview-grid')].map(e=>({columns:getComputedStyle(e).gridTemplateColumns.split(' ').length,compact:!!e.closest('.provider-preview-compact')})),smallActions:controls.filter(e=>['BUTTON','SUMMARY'].includes(e.tagName)&&e.getBoundingClientRect().height<43).map(e=>({text:e.textContent,height:e.getBoundingClientRect().height})),loginPhoto:document.querySelector('[class*="login"][class*="photoPanel"]')?getComputedStyle(document.querySelector('[class*="login"][class*="photoPanel"]')).display:null};
  })()`);
  if(name in publicPages){await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');value.performance=await evaluate(`(()=>{const resources=performance.getEntriesByType('resource');const bytes=match=>resources.filter(r=>match(r.name)).reduce((sum,r)=>sum+r.encodedBodySize,0);return {...responsivePerformance,scope:'Local production server, no CPU/network throttle; initial load observation, not field Core Web Vitals',jsBytes:bytes(name=>/\\.js(?:\\?|$)/.test(name)),fontBytes:bytes(name=>/\\.woff2?(?:\\?|$)/.test(name)),imageBytes:bytes(name=>/\\.(webp|png|jpg|svg)(?:\\?|$)|_next\\/image/.test(name)),resources:resources.length}})()`);}
  results.push({name,...value});if(value.scroll>width||value.outside.length||value.overflow.length||value.invalid||value.text<50||value.previewColumns.some(c=>c.columns!==(c.compact?2:width<=700?1:2)))issues.push({name,width,...value});
  if((selected.includes(name)&&[1440,768,390,360].includes(width))||(name in publicPages&&[1440,768,390,360].includes(width)))await screenshot(name,width);
 }
 // Hydrate the actual filters and cards, then test browser-native dialogs and GET navigation.
 for(const width of widths)for(const count of [0,1,2,100]){
  await command('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:width<700});await navigate('/interactive?count='+count);
  for(let n=0;n<100;n++){if(await evaluate('typeof window.responsiveAudit?.setBroken === "function"'))break;await new Promise(r=>setTimeout(r,25));}
  if(!await evaluate('typeof window.responsiveAudit?.setBroken === "function"'))throw Error('Interactive fixture did not hydrate: '+JSON.stringify(browserErrors));
  const data=await evaluate('({issues:responsiveAudit.issues,cards:document.querySelectorAll(".portal_providerCard").length,columns:document.querySelector(".provider-preview-grid")?getComputedStyle(document.querySelector(".provider-preview-grid")).gridTemplateColumns.split(" ").length:null,href:document.querySelector(".provider-preview-more a").getAttribute("href")})');
  interactions.push({name:'hydrated-provider-preview',width,count,...data});
  if(data.issues.length||data.cards!==Math.min(count,2)||(data.columns!==null&&data.columns!==2)||!data.href.includes('event_date=2035-11-15'))issues.push({name:'interactive-preview',width,count,data});
  if(width<700&&count===2){
   await evaluate('document.querySelector(".portal_mobileFilterButton").click()');
   const modal=await evaluate('({open:document.querySelector("dialog").open,width:document.querySelector("dialog").getBoundingClientRect().width,height:document.querySelector("dialog").getBoundingClientRect().height,focus:document.querySelector("dialog").contains(document.activeElement),city:document.querySelector("dialog input[name=city]").value})');
   if(!modal.open||!modal.focus||modal.width>width||modal.height>800||modal.city!=='Assis')issues.push({name:'mobile-filter-dialog',width,modal});
   interactions.push({name:'mobile-filter-dialog',width,...modal});await screenshot('filters-open',width);
   for(let tab=0;tab<16;tab++)await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
   if(!await evaluate('document.querySelector("dialog").contains(document.activeElement)'))throw Error('Filter dialog lost keyboard focus');
   await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
   const closed=await evaluate('!document.querySelector("dialog").open');if(!closed)throw Error('Escape did not close filters');
   await evaluate('document.querySelector(".portal_mobileFilterButton").click();document.querySelector("dialog input[name=city]").value="Palmital";document.querySelector("dialog input[role=switch]").click()');
   await new Promise(r=>setTimeout(r,30));const before=loaded;await evaluate('document.querySelector("dialog form").requestSubmit()');for(let n=0;n<100&&loaded===before;n++)await new Promise(r=>setTimeout(r,25));
   const applied=await evaluate('({city:new URLSearchParams(location.search).get("city"),budget:new URLSearchParams(location.search).get("budget"),date:new URLSearchParams(location.search).get("event_date")})');if(applied.city!=='Palmital'||applied.budget!=='off'||applied.date!=='2035-11-15')throw Error('Filter GET navigation failed');interactions.push({name:'apply-mobile-filters',width,...applied});
   for(let n=0;n<100&&!await evaluate('typeof window.responsiveAudit?.setBroken === "function"');n++)await new Promise(r=>setTimeout(r,25));
   const clearBefore=loaded;await evaluate('document.querySelector(".portal_mobileFilterButton").click();document.querySelector("dialog form a").click()');for(let n=0;n<100&&loaded===clearBefore;n++)await new Promise(r=>setTimeout(r,25));
   if(!await evaluate('location.pathname==="/interactive"&&!location.search'))throw Error('Clear filter navigation failed');interactions.push({name:'clear-mobile-filters',width});
  }
  if(count===2&&[1440,768,390,360].includes(width)){await navigate('/interactive?count=2');for(let n=0;n<100&&!await evaluate('typeof window.responsiveAudit?.setBroken === "function"');n++)await new Promise(r=>setTimeout(r,25));await screenshot('provider-cards',width,true);await evaluate('document.querySelector(".provider-preview-grid").scrollIntoView({block:"start"});responsiveAudit.setBroken()');for(let n=0;n<100&&await evaluate('document.querySelectorAll(".provider-photo>img").length');n++)await new Promise(r=>setTimeout(r,25));const fallback=await evaluate('document.querySelectorAll(".provider-photo-placeholder").length');if(fallback!==2)throw Error('Broken image fallback failed');interactions.push({name:'broken-provider-image-fallback',width,fallback});}
 }
 // Follow the real category listing link, refresh it and exercise browser history.
 await navigate('/interactive?count=2');const moreBefore=loaded;await evaluate('document.querySelector(".provider-preview-more a").click()');for(let n=0;n<100&&loaded===moreBefore;n++)await new Promise(r=>setTimeout(r,25));
 const more=await evaluate('({path:location.pathname,city:new URLSearchParams(location.search).get("city"),date:new URLSearchParams(location.search).get("event_date"),budget:new URLSearchParams(location.search).get("budget"),title:document.querySelector("h1").textContent})');if(more.path!=='/cliente/explorar/fotografos'||more.city!=='Assis'||more.date!=='2035-11-15'||more.budget!=='on')throw Error('Ver mais lost its destination/context');interactions.push({name:'more-category-link',...more});
 await command('Page.reload');await evaluate('document.fonts.ready');await evaluate('history.back()');for(let n=0;n<100&&!await evaluate('location.pathname==="/interactive"');n++)await new Promise(r=>setTimeout(r,25));if(!await evaluate('location.pathname==="/interactive"'))throw Error('Browser back failed');await evaluate('history.forward()');for(let n=0;n<100&&!await evaluate('location.pathname==="/cliente/explorar/fotografos"');n++)await new Promise(r=>setTimeout(r,25));if(!await evaluate('location.pathname==="/cliente/explorar/fotografos"'))throw Error('Browser forward failed');interactions.push({name:'category-refresh-back-forward'});
 // Native disclosures, low-height menus, internal scrolling and budget expansion.
 for(const name of ['client_home','workspace_inventory_items','admin','crm_pipeline','operations_rsvp'])for(const width of [1440,360]){
  await command('Emulation.setDeviceMetricsOverride',{width,height:500,deviceScaleFactor:1,mobile:width<700});await navigate('/audit/'+name);
  const data=await evaluate(`(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);const nodes=[...document.querySelectorAll('[class*="mobile"] nav,.sidebar-mobile-menu nav')];for(const n of nodes)n.scrollTop=n.scrollHeight;return {scroll:document.documentElement.scrollWidth,budgetDetails:document.querySelector('.portal_budgetDetails')?.open,menuHeight:nodes.map(n=>({height:n.clientHeight,scroll:n.scrollHeight}))}})()`);
  interactions.push({name,width,lowHeight:500,...data});if(data.scroll>width)issues.push({name,width,reason:'expanded menu overflow'});await screenshot(name+'-expanded',width);
 }
 for(const path of ['/entrar','/cadastro/cliente','/interactive?count=2']){await command('Emulation.setDeviceMetricsOverride',{width:390,height:420,deviceScaleFactor:1,mobile:true});await navigate(path);const low=await evaluate('({scroll:document.documentElement.scrollWidth,inputs:[...document.querySelectorAll("input,textarea")].filter(e=>e.offsetWidth).length})');interactions.push({name:'keyboard-viewport-proxy',path,height:420,...low});if(low.scroll>390)issues.push({name:'keyboard-viewport-proxy',path,low});}
 await navigate('/entrar');await command('Page.reload');await evaluate('document.fonts.ready');interactions.push({name:'public-login-refresh',title:await evaluate('document.querySelector("h2").textContent')});
 const completeResults=previousReport?[...previousReport.results.filter(row=>!requested.includes(row.name)),...results]:results;
 writeFileSync(evidence+'/report.json',JSON.stringify({scope:'Actual public Next production pages through a local uncompressed proxy; private React components use synthetic read-only fixtures, not an authenticated Supabase session. Unauthenticated /planos redirects to login; workspace_plans renders the actual plan selection with a pending-account adapter.',widths,checks:completeResults.length,checksInFinalRun:results.length,incrementallyRechecked:requested||null,results:completeResults,issues,interactions,browserErrors},null,2));
 const shots=readdirSync(evidence).filter(f=>f.endsWith('.png'));writeFileSync(evidence+'/index.html','<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>DecPro — auditoria global</title><style>body{font:16px sans-serif;background:#f8f6f2;color:#252525;padding:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}figure{margin:0;background:white;padding:12px}img{width:100%;height:430px;object-fit:contain;object-position:top}a{color:#8f6f46}</style><h1>Auditoria global de responsividade</h1><p>'+results.length+' verificações; dados privados sintéticos. <a href="report.json">Relatório JSON</a></p><main>'+shots.map(f=>'<figure><a href="'+f+'"><img loading="lazy" src="'+f+'" alt="'+f+'"></a><figcaption>'+f+'</figcaption></figure>').join('')+'</main></html>');
 console.log(JSON.stringify({checks:completeResults.length,checksInFinalRun:results.length,issues:issues.map(i=>({name:i.name,width:i.width,scroll:i.scroll,overflow:i.overflow,outside:i.outside,reason:i.reason})),screenshots:shots.length,browserErrors},null,2));if(issues.length)process.exitCode=1;
}finally{socket?.close();chrome.kill();server.close();}
