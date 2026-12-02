import {readFileSync} from './source-files.mjs';
// Real portal components and production CSS/fonts; synthetic read-only data.
// No login, remote mutations or browser tests against customer records.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readdirSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {fixture} from '../tests/macrophase-fixture.mjs';
import {renderClientPortal,portalPreviewKinds} from './client-portal-preview.mjs';

const widths=[1440,1280,1024,768,390,360,320];
const evidence=process.env.AUDIT_EVIDENCE_DIR?pathToFileURL(resolve(process.env.AUDIT_EVIDENCE_DIR)+sep):new URL('../docs/audits/client-portal/',import.meta.url);
const distDir=process.env.AUDIT_DIST_DIR||'.next';
mkdirSync(evidence,{recursive:true});
const {db}=await fixture();
const catalog=(await db.query('select * from provider_categories where active order by sort_order,id')).rows;
await db.close();
const app=process.env.AUDIT_ORIGIN||'http://127.0.0.1:3110';
const root=await(await fetch(app)).text();
const fonts=root.match(/<html[^>]*class="([^"]+)"/)?.[1]||'';
// Next 16.4 exports opaque CSS class names; server source maps keep the mapping.
const classNames=new Map();
for(const file of readdirSync(join(distDir,'server/chunks/ssr')).filter(file=>file.endsWith('.js.map'))){
 const map=JSON.parse(readFileSync(join(distDir,'server/chunks/ssr',file),'utf8'));
 for(const [index,source] of (map.sources||[]).entries()){
  const name=source.match(/\/src\/.*\/([^/]+)\.module\.css /)?.[1];
  const content=map.sourcesContent?.[index]||'';
  if(!name||!content.startsWith('__turbopack_context__.v({'))continue;
  const exports=JSON.parse(content.slice(content.indexOf('{'),content.lastIndexOf('}')+1).replace(/,\s*}/g,'}'));
  for(const [key,value] of Object.entries(exports))classNames.set(value,name.replace('category-discovery','category')+'_'+key);
 }
}
assert.ok(classNames.size,'Production CSS module mapping is required for fixture fidelity');
const cssFiles=readdirSync(join(distDir,'static/chunks')).filter(file=>file.endsWith('.css'));
const css=new Map(cssFiles.map(file=>['/_next/static/chunks/'+file,readFileSync(join(distDir,'static/chunks',file),'utf8').replace(/\.([a-zA-Z_][\w-]*)/g,(whole,name)=>classNames.has(name)?'.'+classNames.get(name):whole).replace(/\.([a-zA-Z][\w-]*)-module__[\w-]+?__([\w-]+)/g,(whole,module,cls)=>module.startsWith('google_')||module.startsWith('rufina_')?whole:'.'+module.replace('category-discovery','category')+'_'+cls)]));
const links=[...css.keys()].map(path=>`<link rel="stylesheet" href="${path}">`).join('');
const paths={home:'/cliente',explore:'/cliente/explorar',category:'/cliente/explorar/fotografos',conversations:'/cliente/conversas',planning:'/cliente/planejamento',expenses:'/cliente/gastos',favorites:'/cliente/favoritos',settings:'/cliente/configuracoes',sites:'/cliente/sites',proposals:'/cliente/propostas',privacy:'/cliente/privacidade',empty:'/cliente/explorar?empty=1'};
const cache=new Map();
for(const kind of portalPreviewKinds)cache.set(paths[kind],await renderClientPortal(kind,catalog));
const server=createServer(async(req,res)=>{
 try {
  if(css.has(req.url)){res.setHeader('Content-Type','text/css');res.end(css.get(req.url));return;}
  const url=new URL(req.url,'http://localhost');
  const category=catalog.find(category=>url.pathname==='/cliente/'+category.slug||url.pathname==='/cliente/explorar/'+category.slug);
  const kind=Object.keys(paths).find(kind=>paths[kind]===req.url)||Object.keys(paths).find(kind=>paths[kind]===url.pathname)||(category?'category':null);
  if(kind){
   const markup=cache.get(req.url)||await renderClientPortal(kind,catalog,{search:Object.fromEntries(url.searchParams),empty:url.searchParams.has('empty'),categorySlug:category?.slug});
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
const results=[],issues=[],interactions=[];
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
 async function navigate(path){const before=loaded;await command('Page.navigate',{url:origin+path});for(let n=0;n<100&&loaded===before;n++)await new Promise(resolve=>setTimeout(resolve,50));await evaluate('document.fonts.ready');}
 await command('Page.enable');
 for(const kind of portalPreviewKinds)for(const width of widths){
  await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<700});await navigate(paths[kind]);
  const value=await evaluate(`(()=>{
   const box=el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height}},main=document.querySelector('.portal_main'),grid=document.querySelector('.category_grid'),cards=[...document.querySelectorAll('.category_card')],query=document.querySelector('#category-search');
   const visible=el=>!!(el.offsetWidth||el.offsetHeight||el.getClientRects().length);
   const clipped=[...document.querySelectorAll('h1,h2,h3,.portal_price,.portal_summary strong')].filter(visible).filter(el=>el.scrollWidth>el.clientWidth+2||(el.scrollHeight>el.clientHeight+2&&getComputedStyle(el).webkitLineClamp==='none'&&['hidden','clip'].includes(getComputedStyle(el).overflowY))).map(el=>({text:el.textContent,class:el.className}));
   const beyond=[...document.querySelectorAll('main input, main button,main select,main h1,main h2,main h3')].filter(visible).filter(el=>{const b=el.getBoundingClientRect();return b.right>innerWidth+2||b.left<0}).map(el=>({tag:el.tagName,text:el.textContent,class:el.className}));
   const sidebar=document.querySelector('.portal_sidebar');
   const sidebarClipped=[...sidebar.querySelectorAll('a,button,input')].filter(visible).filter(el=>{const b=el.getBoundingClientRect(),s=sidebar.getBoundingClientRect();return b.right>s.right+2||b.left<s.left-2}).map(el=>({text:el.textContent,class:el.className}));
   return {width:innerWidth,scroll:document.documentElement.scrollWidth,main:box(main),sidebar:getComputedStyle(sidebar).display,sidebarWidth:sidebar.clientWidth,sidebarScroll:sidebar.scrollWidth,sidebarClipped,menu:getComputedStyle(document.querySelector('.portal_mobile')).display,background:getComputedStyle(document.querySelector('.portal_shell')).backgroundColor,font:getComputedStyle(main).fontFamily,titleFont:getComputedStyle(document.querySelector('h1')||main).fontFamily,titleSize:getComputedStyle(document.querySelector('h1')||main).fontSize,grid:grid?{...box(grid),columns:getComputedStyle(grid).gridTemplateColumns,gap:getComputedStyle(grid).gap}:null,cards:cards.map(el=>({...box(el),title:el.querySelector('h3').textContent,titleSize:getComputedStyle(el.querySelector('h3')).fontSize,padding:getComputedStyle(el).padding,background:getComputedStyle(el).backgroundColor})),query:query?box(query):null,clipped,beyond,invalid:document.querySelectorAll('a a,button button,form form,header header').length};
  })()`);
  results.push({kind,...value});
  if(value.scroll>width||value.clipped.length||value.beyond.length||value.invalid||value.sidebarClipped.length||parseFloat(value.titleSize)<28)issues.push({kind,width,reason:'overflow/clipping/HTML/heading',detail:{scroll:value.scroll,clipped:value.clipped,beyond:value.beyond,invalid:value.invalid,sidebarWidth:value.sidebarWidth,sidebarScroll:value.sidebarScroll,sidebarClipped:value.sidebarClipped,titleSize:value.titleSize}});
  if(kind==='explore'){
   const expected=width>=1400?5:width>1100?4:width>820?3:2;
   if(value.cards.length!==catalog.length||value.grid.columns.split(' ').length!==expected||value.cards.some(card=>card.width<Math.min(140,(width-44)/2)||card.height<150)||value.query.width<180)issues.push({kind,width,reason:'category dimensions',detail:value});
   if(value.background!=='rgb(247, 245, 239)'||!value.titleFont.includes('Geist')||!value.font.includes('Geist'))issues.push({kind,width,reason:'design tokens/fonts',detail:value});
  }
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
 const report={catalogCount:catalog.length,scope:'Real React page/components and compiled production CSS/font assets, with synthetic read-only data instead of an authenticated Supabase session.',cssFiles,viewports:results,interactions,issues};
 writeFileSync(new URL('responsive.json',evidence),JSON.stringify(report,null,2));
 console.log(JSON.stringify({checks:results.length,catalogCount:catalog.length,issues,interactions,screenshots:evidence.pathname},null,2));
 assert.equal(issues.length,0,'Responsive problems saved in responsive.json');
}finally{socket?.close();chrome.kill();server.close();}
