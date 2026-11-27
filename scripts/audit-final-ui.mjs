import {readFileSync} from './source-files.mjs';
// Isolated read-only fixtures render real components. No Supabase writes/sessions.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {macrophaseKinds as legacyKinds,renderMacrophase as renderLegacy} from './macrophase-preview.mjs';
import {planningPreviewKinds,renderPlanningPreview} from './planning-preview.mjs';
import {finalKinds,renderFinal} from './final-preview.mjs';
const macrophaseKinds=[...legacyKinds,...planningPreviewKinds.map(k=>'planning_'+k),...finalKinds];
const renderMacrophase=k=>finalKinds.includes(k)?renderFinal(k):k.startsWith('planning_')?renderPlanningPreview(k.slice(9)):renderLegacy(k);
const origin=process.env.AUDIT_ORIGIN||'http://127.0.0.1:3109';
const home=await(await fetch(origin+'/entrar',{signal:AbortSignal.timeout(10000)})).text();
const fonts=home.match(/<html[^>]*class="([^"]+)"/)?.[1]||'';
const links=[...home.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)].map(m=>m[0]).join('');
const sheets=[['privacy','../src/components/privacy/privacy.module.css'],['assist','../src/components/assist/assist.module.css'],['operations','../src/components/operations/operations.module.css'],['site','../src/components/event-sites/site.module.css'],['growth','../src/components/growth/growth.module.css'],['planning','../src/components/planning/planning.module.css'],['admin','../src/components/admin/admin.module.css'],['wizard','../src/components/events/wizard.module.css'],['portal','../src/components/marketplace/portal.module.css'],['commercial','../src/components/commercial/commercial.module.css'],['contracts','../src/components/contracts/contracts.module.css']];
const css=sheets.map(([prefix,file])=>{const globals=[];return readFileSync(new URL(file,import.meta.url),'utf8').replace(/:global\(([^)]+)\)/g,(_,value)=>{globals.push(value);return `GLOBAL${globals.length-1}`;}).replace(/\.([a-zA-Z_][\w-]*)/g,`.${prefix}_$1`).replace(/GLOBAL(\d+)/g,(_,index)=>globals[Number(index)]);}).join('\n');
const rendered=new Map();for(const kind of macrophaseKinds)rendered.set(kind,await renderMacrophase(kind));
console.log('Components rendered. Starting browser audit.');
const directory=mkdtempSync(join(tmpdir(),'decpro-final-ui-'));
const server=createServer(async(req,res)=>{try{if(req.url.startsWith('/?kind=')){const kind=new URL(req.url,'http://localhost').searchParams.get('kind');res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html class="${fonts}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${links}<style>${css}</style></head><body>${rendered.get(kind)}</body></html>`);}else{const response=await fetch(origin+req.url);res.statusCode=response.status;res.setHeader('Content-Type',response.headers.get('content-type')||'application/octet-stream');res.end(Buffer.from(await response.arrayBuffer()));}}catch(error){res.statusCode=500;res.end(error.message);}});
await new Promise(resolve=>server.listen(3110,'127.0.0.1',resolve));
const chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9239',`--user-data-dir=${directory}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
chrome.on('error',error=>console.error(error.message));
let socket;
try{
 let pages;for(let n=0;n<40;n++){try{pages=await(await fetch('http://127.0.0.1:9239/json',{signal:AbortSignal.timeout(1000)})).json();break;}catch{await new Promise(r=>setTimeout(r,100));}}
 socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
 let id=0;const pending=new Map();socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id){const request=pending.get(message.id);pending.delete(message.id);if(message.error)request.reject(new Error(message.error.message));else request.resolve(message.result);}};
 function command(method,params={}){return new Promise((resolve,reject)=>{const request=++id;pending.set(request,{resolve,reject});socket.send(JSON.stringify({id:request,method,params}));});}
 await command('Page.enable');const results=[];
 for(const width of process.env.AUDIT_WIDTHS?process.env.AUDIT_WIDTHS.split(',').map(Number):[1440,1280,1024,768,390,360])for(const kind of process.env.AUDIT_KINDS?process.env.AUDIT_KINDS.split(','):macrophaseKinds){
  await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<700});await command('Page.navigate',{url:`http://127.0.0.1:3110/?kind=${kind}`});await new Promise(r=>setTimeout(r,350));
  if(true)await command('Runtime.evaluate',{expression:"document.querySelectorAll('main details').forEach(d=>d.open=true)"});
  const result=await command('Runtime.evaluate',{expression:`(async()=>{await document.fonts.ready;return {width:innerWidth,kind:${JSON.stringify(kind)},scroll:document.documentElement.scrollWidth,titleFont:getComputedStyle(document.querySelector('h1')||document.querySelector('h2')).fontFamily,body:document.body.innerText.length,outside:[...document.querySelectorAll('body *')].map(el=>({tag:el.tagName,cls:el.className,right:el.getBoundingClientRect().right,width:el.getBoundingClientRect().width})).filter(el=>el.right>innerWidth+1).slice(0,20)};})()`,awaitPromise:true,returnByValue:true});
  results.push(result.result.value);if(!result.result.value||result.result.value.body<100)throw new Error(`Incomplete fixture: ${kind}`);if(result.result.value.scroll>width){console.log(JSON.stringify(result.result.value));const screenshot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(join(directory,`overflow-${kind}-${width}.png`),Buffer.from(screenshot.data,'base64'));console.log(directory);throw new Error(`Horizontal overflow: ${kind} at ${width}`); }
  if((width===1440||width===390)&&macrophaseKinds.includes(kind)){const screenshot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(join(directory,`${kind}-${width}.png`),Buffer.from(screenshot.data,'base64'));}
 }
 const privateRoutes=[];for(const route of ['/assistente','/conta/privacidade','/cliente/assistente','/cliente/privacidade','/daniel/olimbo@@/decpro22/privacidade','/notificacoes','/cliente/comparar','/cliente/sites','/cliente/sites/40000000-0000-4000-8000-000000000001','/acervo/etiquetas','/acervo/escanear','/eventos/40000000-0000-4000-8000-000000000001/operacao','/eventos/40000000-0000-4000-8000-000000000001/site','/daniel/olimbo@@/decpro22/demanda']){const response=await fetch(origin+route,{redirect:'manual'});if(![303,307,308].includes(response.status)||!response.headers.get('location')?.includes('/entrar'))throw new Error(`Unauthenticated route not protected: ${route}`);privateRoutes.push({route,status:response.status});}
 writeFileSync(join(directory,'report.json'),JSON.stringify({viewports:results,privateRoutes},null,2));
 console.log(JSON.stringify({checks:results.length,widths:[...new Set(results.map(row=>row.width))],pageOverflow:0,privateRoutes,screenshots:directory},null,2));
}finally{socket?.close();chrome.kill();server.close();}
