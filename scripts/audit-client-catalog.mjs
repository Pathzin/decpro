import {readFileSync} from './source-files.mjs';
// Real portal components and production CSS/fonts; synthetic read-only data.
// No login, remote mutations or browser tests against customer records.
import assert from 'node:assert/strict';
import {responsiveInteractiveMarkup,responsiveInteractiveBrowser} from './responsive-interactive-fixture.mjs';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readdirSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fixture} from '../tests/macrophase-fixture.mjs';
import {renderClientPortal,portalPreviewKinds} from './client-portal-preview.mjs';

const widths=[1440,1280,1024,768,412,390,375,360];
const kinds=[...portalPreviewKinds,'all-providers','long-cards'];
const evidence=new URL('../docs/audits/client-catalog/',import.meta.url);
mkdirSync(evidence,{recursive:true});
const {db}=await fixture();
const catalog=(await db.query('select * from provider_categories where active order by sort_order,id')).rows;
await db.close();
const app=process.env.AUDIT_ORIGIN||'http://127.0.0.1:3110';
const root=await(await fetch(app)).text();
const fonts=root.match(/<html[^>]*class="([^"]+)"/)?.[1]||'';
const cssFiles=readdirSync('.next/static/chunks').filter(file=>file.endsWith('.css'));
const css=new Map(cssFiles.map(file=>['/_next/static/chunks/'+file,readFileSync('.next/static/chunks/'+file,'utf8').replace(/\.([a-zA-Z][\w-]*)-module__[\w-]+?__([\w-]+)/g,(whole,module,cls)=>module.startsWith('google_')||module.startsWith('rufina_')?whole:'.'+module.replace('category-discovery','category')+'_'+cls)]));
const links=[...css.keys()].map(path=>`<link rel="stylesheet" href="${path}">`).join('');
const paths={home:'/cliente',explore:'/cliente/explorar',category:'/cliente/explorar/fotografos',conversations:'/cliente/conversas',planning:'/cliente/planejamento',expenses:'/cliente/gastos',favorites:'/cliente/favoritos',settings:'/cliente/configuracoes',assist:'/cliente/assistente',sites:'/cliente/sites',proposals:'/cliente/propostas',privacy:'/cliente/privacidade',empty:'/cliente/explorar?empty=1','all-providers':'/cliente/explorar?tab=profissionais','long-cards':'/cliente/explorar/fotografos?stress=1'};
const cache=new Map();
for(const kind of portalPreviewKinds)cache.set(paths[kind],await renderClientPortal(kind,catalog));
cache.set(paths['all-providers'],await renderClientPortal('explore',catalog,{search:{tab:'profissionais'}}));
const stress=Array.from({length:12},(_,i)=>({id:'long-'+i,professional_name:'Mariana Silva',company_name:i%2?'Histórias e Celebrações — Fotografia e Filme de Casamentos':'Estúdio de Fotografia e Produção Audiovisual da Região de Cândido Mota',category_id:'photographer',category_name:'Fotografia e Filme de Casamentos',city:'São José do Rio Preto',state:'SP',starting_price:i%2?null:12345678.90,cover_path:'/photo.optimized.webp',avatar_path:null,search_date:'2035-11-15',date_availability:i%2?'unknown':'available',partner:i%2===0,trust:{rating:4.9,review_count:1234,verified:true},recommendation_reasons:['Atende à região do evento','Avaliações verificadas de contratações pelo DecPro']}));
cache.set(paths['long-cards'],await renderClientPortal('category',catalog,{providers:stress,images:new Map([['/photo.thumb.webp','/images/landing-studio.webp']])}));
const server=createServer(async(req,res)=>{
 try {
  if(req.url==='/interactive.js'){res.setHeader('Content-Type','text/javascript');res.end(responsiveInteractiveBrowser);return;}
  if(req.url.startsWith('/interactive?')||req.url==='/interactive'){const search=Object.fromEntries(new URL(req.url,'http://localhost').searchParams);res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="pt-BR" class="'+fonts+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+links+'</head><body><div id="root">'+responsiveInteractiveMarkup(search)+'</div><script src="/interactive.js"></script></body></html>');return;}
  if(css.has(req.url)){res.setHeader('Content-Type','text/css');res.end(css.get(req.url));return;}
  const url=new URL(req.url,'http://localhost');
  const category=catalog.find(category=>url.pathname==='/cliente/'+category.slug||url.pathname==='/cliente/explorar/'+category.slug);
  const kind=Object.keys(paths).find(kind=>paths[kind]===req.url)||Object.keys(paths).find(kind=>paths[kind]===url.pathname)||(category?'category':null);
  if(kind){
   const markup=cache.get(req.url)||await renderClientPortal(kind==='all-providers'?'explore':kind==='long-cards'?'category':kind,catalog,{search:Object.fromEntries(url.searchParams),empty:url.searchParams.has('empty'),categorySlug:category?.slug});
   res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html lang="pt-BR" class="${fonts}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${links}</head><body>${markup}</body></html>`);return;
  }
  const response=await fetch(app+req.url);res.statusCode=response.status;res.setHeader('Content-Type',response.headers.get('content-type')||'application/octet-stream');res.end(Buffer.from(await response.arrayBuffer()));
 }catch(error){res.statusCode=500;res.end(error.stack);}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`;
const profile=mkdtempSync(join(tmpdir(),'decpro-client-visual-'));
const chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
const results=[],issues=[],interactions=[],browserErrors=[];
try {
 let port;for(let n=0;n<100;n++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await new Promise(resolve=>setTimeout(resolve,100));}}
 if(!port)throw Error('Chrome did not start');
 const pages=await(await fetch(`http://127.0.0.1:${port}/json`)).json();
 socket=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
 let id=0,loaded=0;const pending=new Map();
 socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.method==='Page.loadEventFired')loaded++;if(!message.id)return;const request=pending.get(message.id);if(!request)return;pending.delete(message.id);clearTimeout(request.timer);if(message.error)request.reject(Error(message.error.message));else request.resolve(message.result);};
 function command(method,params={}){return new Promise((resolve,reject)=>{const request=++id,timer=setTimeout(()=>{pending.delete(request);reject(Error('CDP timeout '+method));},20000);pending.set(request,{resolve,reject,timer});socket.send(JSON.stringify({id:request,method,params}));});}
 async function evaluate(expression){const value=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(value.exceptionDetails)throw Error(value.exceptionDetails.exception?.description||value.exceptionDetails.text);return value.result.value;}
 async function screenshot(name,width,full=false){const {contentSize}=await command('Page.getLayoutMetrics');const result=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:full,...(full?{clip:{x:0,y:0,width,height:Math.ceil(contentSize.height),scale:1}}:{})});writeFileSync(new URL(name+'-'+width+'.png',evidence),Buffer.from(result.data,'base64'));}
 async function navigate(path){const before=loaded;await command('Page.navigate',{url:origin+path});for(let n=0;n<100&&loaded===before;n++)await new Promise(resolve=>setTimeout(resolve,50));await evaluate('document.fonts.ready');}
 await command('Page.enable');
 for(const kind of kinds)for(const width of widths){
  await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<700});await navigate(paths[kind]);
  const value=await evaluate(`(()=>{
   const box=el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height}},main=document.querySelector('.portal_main'),grid=document.querySelector('.category_grid'),cards=[...document.querySelectorAll('.category_card')],query=document.querySelector('#category-search');
   const visible=el=>el.checkVisibility({visibilityProperty:true,contentVisibilityAuto:true});
   const clipped=[...document.querySelectorAll('h1,h2,h3,.portal_price,.portal_summary strong')].filter(visible).filter(el=>el.scrollWidth>el.clientWidth+2||(el.scrollHeight>el.clientHeight+2&&getComputedStyle(el).webkitLineClamp==='none')).map(el=>({text:el.textContent,class:el.className}));
   const beyond=[...document.querySelectorAll('main input, main button,main select,main h1,main h2,main h3')].filter(visible).filter(el=>{const b=el.getBoundingClientRect();return b.right>innerWidth+2||b.left<0}).map(el=>({tag:el.tagName,text:el.textContent,class:el.className}));
   const sidebar=document.querySelector('.portal_sidebar');
   return {width:innerWidth,scroll:document.documentElement.scrollWidth,main:box(main),sidebar:getComputedStyle(sidebar).display,sidebarWidth:sidebar.clientWidth,sidebarScroll:sidebar.scrollWidth,menu:getComputedStyle(document.querySelector('.portal_mobile')).display,background:getComputedStyle(document.querySelector('.portal_shell')).backgroundColor,font:getComputedStyle(main).fontFamily,titleFont:getComputedStyle(document.querySelector('h1')||main).fontFamily,titleSize:getComputedStyle(document.querySelector('h1')||main).fontSize,grid:grid?{...box(grid),columns:getComputedStyle(grid).gridTemplateColumns,gap:getComputedStyle(grid).gap}:null,cards:cards.map(el=>({...box(el),title:el.querySelector('h3').textContent,titleSize:getComputedStyle(el.querySelector('h3')).fontSize,padding:getComputedStyle(el).padding,background:getComputedStyle(el).backgroundColor})),query:query?box(query):null,providerCards:[...document.querySelectorAll('.portal_providerCard')].map(el=>({...box(el),name:el.querySelector('h3').textContent,photo:box(el.querySelector('.provider-photo')),body:box(el.querySelector('.portal_cardBody'))})),cardContentBeyond:[...document.querySelectorAll('.portal_providerCard')].flatMap(card=>{const boundary=card.getBoundingClientRect();return [...card.querySelectorAll('h3,p,strong,.portal_cardBadges,button,summary,a')].filter(visible).filter(el=>{const b=el.getBoundingClientRect();return b.left<boundary.left-1||b.right>boundary.right+1}).map(el=>el.textContent)}),providerColumns:[...document.querySelectorAll('.portal_grid,.provider-preview-grid')].map(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),clipped,beyond,invalid:document.querySelectorAll('a a,button button,form form,header header').length};
  })()`);
  results.push({kind,...value});
  if(value.cardContentBeyond.length||value.scroll>width||value.clipped.length||value.beyond.length||value.invalid||(value.sidebar!=='none'&&value.sidebarScroll>value.sidebarWidth+1)||parseFloat(value.titleSize)<28)issues.push({kind,width,reason:'overflow/clipping/HTML/heading',detail:{scroll:value.scroll,cardContentBeyond:value.cardContentBeyond,clipped:value.clipped,beyond:value.beyond,invalid:value.invalid,sidebarWidth:value.sidebarWidth,sidebarScroll:value.sidebarScroll,titleSize:value.titleSize}});
  if(kind==='explore'){
   const expected=width>=1400?5:width>1100?4:width>820?3:2;
   if(value.cards.length!==catalog.length||value.grid.columns.split(' ').length!==expected||value.cards.some(card=>card.width<140||card.height<150)||value.query.width<180)issues.push({kind,width,reason:'category dimensions',detail:value});
   if(value.background!=='rgb(248, 246, 242)'||!value.titleFont.includes('Rufina')||!value.font.includes('Google Sans Flex'))issues.push({kind,width,reason:'design tokens/fonts',detail:value});
  }
  if(['category','favorites','all-providers','long-cards'].includes(kind)&&[1440,768,412,390,375,360].includes(width))await screenshot(kind,width);
  if(value.providerColumns.some(columns=>columns!==((kind==='explore'||kind==='empty')?2:width>=1400?4:width>820?3:2)))issues.push({kind,width,reason:'provider grid columns',detail:value.providerColumns});
  if(kind==='home'||kind==='explore'||(width===360&&!['category','empty'].includes(kind))){const screenshot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(new URL(`${kind}-${width}.png`,evidence),Buffer.from(screenshot.data,'base64'));}
  if((kind==='home'||kind==='explore')&&(width===1440||width===360)){
   const {contentSize}=await command('Page.getLayoutMetrics');const screenshot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.ceil(contentSize.height),scale:1}});writeFileSync(new URL(`${kind}-${width}-full.png`,evidence),Buffer.from(screenshot.data,'base64'));
  }
 }
 writeFileSync(new URL('responsive.json',evidence),JSON.stringify({catalogCount:catalog.length,viewports:results,issues},null,2));
 // Inspect the lower dashboard and professional section, beyond the category grid.
 for(const kind of ['home','explore'])for(const width of [1440,768,360]){
  await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<700});await navigate(paths[kind]);
  await evaluate(`document.querySelector(${JSON.stringify(kind==='home'?'.dashboard_columns':'.portal_providerSection')}).scrollIntoView({block:'start'})`);
  const screenshot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(new URL(`${kind}-${width}-lower.png`,evidence),Buffer.from(screenshot.data,'base64'));
 }
 // Low-height sidebar/drawer remains usable through its own vertical scroll.
 for(const width of [1440,390]){
  await command('Emulation.setDeviceMetricsOverride',{width,height:500,deviceScaleFactor:1,mobile:width<700});await navigate(paths.home);
  if(width<700)await evaluate("document.querySelector('.portal_mobile').open=true");
  const value=await evaluate(`(()=>{const nav=document.querySelector(${JSON.stringify(width<700?'.portal_mobile .portal_nav':'.portal_sidebar')});nav.scrollTop=nav.scrollHeight;return {height:nav.clientHeight,scroll:nav.scrollHeight,overflow:getComputedStyle(nav).overflowY,lastVisible:nav.querySelector('a:last-child').getBoundingClientRect().bottom<=innerHeight+1,pageWidth:document.documentElement.scrollWidth}})()`);
  interactions.push({kind:'low-height-menu',width,...value});if(!value.lastVisible||value.pageWidth>width)issues.push({kind:'low-height-menu',width,detail:value});
 }
 await command('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await navigate(paths.explore);
 await evaluate("document.querySelector('#category-search').value='SALÃO';document.querySelector('.category_search [name=city]').value='Assis';document.querySelector('.category_search [name=state]').value='SP';document.querySelector('.category_search').requestSubmit()");
 for(let n=0;n<100;n++){if(await evaluate("location.search.includes('SAL')&&document.querySelectorAll('.category_card').length===1"))break;await new Promise(resolve=>setTimeout(resolve,50));}
 const searched=await evaluate("({url:location.pathname+location.search,cards:[...document.querySelectorAll('.category_card')].map(el=>({href:el.getAttribute('href'),label:el.getAttribute('aria-label')})),city:document.querySelector('.category_search [name=city]').value})");
 assert.equal(searched.cards.length,1);assert.match(searched.cards[0].href,/chacaras-saloes\?city=Assis&state=SP/);interactions.push({kind:'search-and-region',...searched});
 await navigate(paths.explore);
 await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
 await evaluate("document.querySelector('.category_card').focus()");
 const focus=await evaluate("({focused:document.activeElement.matches('.category_card'),outline:getComputedStyle(document.activeElement).outlineStyle,outlineWidth:getComputedStyle(document.activeElement).outlineWidth})");
 assert.equal(focus.focused,true);assert.notEqual(focus.outline,'none');
 await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
 assert.equal(await evaluate("document.activeElement.matches('.category_card')"),true);
 const target=await evaluate('document.activeElement.getAttribute("href")');
 await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 for(let n=0;n<60;n++){if(await evaluate('location.pathname')===target.split('?')[0])break;await new Promise(resolve=>setTimeout(resolve,50));}
 assert.equal(await evaluate('location.pathname'),target.split('?')[0]);interactions.push({kind:'keyboard-card-navigation',target,...focus});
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
   for(let n=0;n<100&&!await evaluate('document.querySelector("dialog").open&&!!document.querySelector("dialog input[name=city]")');n++)await new Promise(r=>setTimeout(r,10));
   const modal=await evaluate('({open:document.querySelector("dialog").open,width:document.querySelector("dialog").getBoundingClientRect().width,height:document.querySelector("dialog").getBoundingClientRect().height,focus:document.querySelector("dialog").contains(document.activeElement),city:document.querySelector("dialog input[name=city]").value})');
   if(!modal.open||!modal.focus||modal.width>width||modal.height>800||modal.city!=='Assis')issues.push({name:'mobile-filter-dialog',width,modal});
   interactions.push({name:'mobile-filter-dialog',width,...modal});await screenshot('filters-open',width);
   for(let tab=0;tab<16;tab++)await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
   if(!await evaluate('document.querySelector("dialog").contains(document.activeElement)'))throw Error('Filter dialog lost keyboard focus');
   await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
   for(let n=0;n<100&&!await evaluate('!document.querySelector("dialog").open&&!document.querySelector("dialog input")');n++)await new Promise(r=>setTimeout(r,10));
   const closed=await evaluate('!document.querySelector("dialog").open');if(!closed)throw Error('Escape did not close filters');
   await evaluate('document.querySelector(".portal_mobileFilterButton").click()');for(let n=0;n<100&&!await evaluate('!!document.querySelector("dialog input[name=city]")');n++)await new Promise(r=>setTimeout(r,10));await evaluate('document.querySelector("dialog input[name=city]").value="Palmital";document.querySelector("dialog input[role=switch]").click()');
   await new Promise(r=>setTimeout(r,30));const before=loaded;await evaluate('document.querySelector("dialog form").requestSubmit()');for(let n=0;n<100&&loaded===before;n++)await new Promise(r=>setTimeout(r,25));
   const applied=await evaluate('({city:new URLSearchParams(location.search).get("city"),budget:new URLSearchParams(location.search).get("budget"),date:new URLSearchParams(location.search).get("event_date")})');if(applied.city!=='Palmital'||applied.budget!=='off'||applied.date!=='2035-11-15')throw Error('Filter GET navigation failed');interactions.push({name:'apply-mobile-filters',width,...applied});
   for(let n=0;n<100&&!await evaluate('typeof window.responsiveAudit?.setBroken === "function"');n++)await new Promise(r=>setTimeout(r,25));
   const clearBefore=loaded;await evaluate('document.querySelector(".portal_mobileFilterButton").click()');for(let n=0;n<100&&!await evaluate('!!document.querySelector("dialog form a")');n++)await new Promise(r=>setTimeout(r,10));await evaluate('document.querySelector("dialog form a").click()');for(let n=0;n<100&&loaded===clearBefore;n++)await new Promise(r=>setTimeout(r,25));
   if(!await evaluate('location.pathname==="/interactive"&&!location.search'))throw Error('Clear filter navigation failed');interactions.push({name:'clear-mobile-filters',width});
  }
  if(count===2){
   await evaluate('document.querySelector(".portal_cardOptions").open=true;document.querySelector(".portal_cardSecondary button").click()');
   await new Promise(resolve=>setTimeout(resolve,30));
   const comparison=await evaluate('({selected:document.querySelector(".portal_cardSecondary button").getAttribute("aria-pressed"),bar:[...document.querySelectorAll("aside")].some(e=>e.getAttribute("aria-label")==="Seleção para comparar"),scroll:document.documentElement.scrollWidth})');
   assert.equal(comparison.selected,'true');assert.equal(comparison.bar,true);assert.ok(comparison.scroll<=width);
   interactions.push({name:'card-comparison',width,...comparison});
   await evaluate('document.querySelector(".portal_cardSecondary button").click()');
  }
  if(count===2&&[1440,768,390,360].includes(width)){await navigate('/interactive?count=2');for(let n=0;n<100&&!await evaluate('typeof window.responsiveAudit?.setBroken === "function"');n++)await new Promise(r=>setTimeout(r,25));await screenshot('provider-cards',width,true);await evaluate('document.querySelector(".provider-preview-grid").scrollIntoView({block:"start"});responsiveAudit.setBroken()');for(let n=0;n<100&&await evaluate('document.querySelectorAll(".provider-photo>img").length');n++)await new Promise(r=>setTimeout(r,25));const fallback=await evaluate('document.querySelectorAll(".provider-photo-placeholder").length');if(fallback!==2)throw Error('Broken image fallback failed');interactions.push({name:'broken-provider-image-fallback',width,fallback});}
 }
 // Follow the real category listing link, refresh it and exercise browser history.
 await navigate('/interactive?count=2');const moreBefore=loaded;await evaluate('document.querySelector(".provider-preview-more a").click()');for(let n=0;n<100&&loaded===moreBefore;n++)await new Promise(r=>setTimeout(r,25));
 const more=await evaluate('({path:location.pathname,city:new URLSearchParams(location.search).get("city"),date:new URLSearchParams(location.search).get("event_date"),budget:new URLSearchParams(location.search).get("budget"),title:document.querySelector("h1").textContent})');if(more.path!=='/cliente/explorar/fotografos'||more.city!=='Assis'||more.date!=='2035-11-15'||more.budget!=='on')throw Error('Ver mais lost its destination/context');interactions.push({name:'more-category-link',...more});
 await command('Page.reload');await evaluate('document.fonts.ready');await evaluate('history.back()');for(let n=0;n<100&&!await evaluate('location.pathname==="/interactive"');n++)await new Promise(r=>setTimeout(r,25));if(!await evaluate('location.pathname==="/interactive"'))throw Error('Browser back failed');await evaluate('history.forward()');for(let n=0;n<100&&!await evaluate('location.pathname==="/cliente/explorar/fotografos"');n++)await new Promise(r=>setTimeout(r,25));if(!await evaluate('location.pathname==="/cliente/explorar/fotografos"'))throw Error('Browser forward failed');interactions.push({name:'category-refresh-back-forward'});

 const report={catalogCount:catalog.length,scope:'Real React page/components and compiled production CSS/font assets, with synthetic read-only data instead of an authenticated Supabase session.',cssFiles,viewports:results,interactions,issues};
 writeFileSync(new URL('responsive.json',evidence),JSON.stringify(report,null,2));
 const shots=readdirSync(evidence).filter(file=>file.endsWith('.png'));
 writeFileSync(new URL('index.html',evidence),'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>DecPro — cards compactos</title><style>body{font:16px sans-serif;background:#f8f6f2;padding:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}figure{margin:0;background:white;padding:12px}img{width:100%;height:460px;object-fit:contain;object-position:top}</style><h1>Cards compactos do portal</h1><p>Dados sintéticos; componentes reais e CSS de produção. <a href="responsive.json">Medições</a></p><main>'+shots.map(file=>'<figure><a href="'+file+'"><img loading="lazy" src="'+file+'" alt="'+file+'"></a><figcaption>'+file+'</figcaption></figure>').join('')+'</main></html>');
 console.log(JSON.stringify({checks:results.length,catalogCount:catalog.length,issues,interactions,screenshots:evidence.pathname},null,2));
 assert.equal(issues.length,0,'Responsive problems saved in responsive.json');
}finally{socket?.close();chrome.kill();server.close();}
