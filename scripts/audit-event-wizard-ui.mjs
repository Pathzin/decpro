import {readFileSync} from './source-files.mjs';
// Read-only browser check. Test fixtures render the actual admin components;
// authenticated production pages are never replaced or written to.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderWizardPreview } from './event-wizard-preview.mjs';
const origin=process.env.AUDIT_ORIGIN||'http://127.0.0.1:3100';
const home=await(await fetch(origin)).text(),fonts=home.match(/<html[^>]*class="([^"]+)"/)?.[1]||'';
const links=[...home.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)].map(m=>m[0]).join('');
const globals=[];
const css=readFileSync(new URL('../src/components/events/wizard.module.css',import.meta.url),'utf8').replace(/:global\(([^)]+)\)/g,(_,value)=>{globals.push(value);return `GLOBAL${globals.length-1}`;}).replace(/\.([a-zA-Z_][\w-]*)/g,'.wizard_$1').replace(/GLOBAL(\d+)/g,(_,index)=>globals[Number(index)]);
const directory=mkdtempSync(join(tmpdir(),'decpro-wizard-ui-'));
const server=createServer(async(req,res)=>{if(req.url.startsWith('/?step=')){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html class="${fonts}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${links}<style>${css}</style></head><body>${renderWizardPreview(Number(new URL(req.url,'http://localhost').searchParams.get('step')))}</body></html>`);}else{try{const response=await fetch(origin+req.url);res.statusCode=response.status;res.setHeader('Content-Type',response.headers.get('content-type')||'application/octet-stream');res.end(Buffer.from(await response.arrayBuffer()));}catch{res.statusCode=502;res.end();}}});
await new Promise(resolve=>server.listen(3106,'127.0.0.1',resolve));
const chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9236',`--user-data-dir=${directory}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
try{
 let pages;for(let n=0;n<40;n++){try{pages=await(await fetch('http://127.0.0.1:9236/json')).json();break;}catch{await new Promise(r=>setTimeout(r,100));}}
 socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
 let id=0;const pending=new Map();socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id){const request=pending.get(message.id);pending.delete(message.id);if(message.error)request.reject(new Error(message.error.message));else request.resolve(message.result);}};
 function command(method,params={}){return new Promise((resolve,reject)=>{const request=++id;pending.set(request,{resolve,reject});socket.send(JSON.stringify({id:request,method,params}));});}
 await command('Page.enable');const results=[];
 for(const width of [1440,1280,1024,768,390,360])for(const step of [0,1,2,3,4,5]){
  await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<700});await command('Page.navigate',{url:`http://127.0.0.1:3106/?step=${step}`});await new Promise(r=>setTimeout(r,350));
  const result=await command('Runtime.evaluate',{expression:`(async()=>{await document.fonts.ready;return {width:innerWidth,step:${step},scroll:document.documentElement.scrollWidth,titleFont:getComputedStyle(document.querySelector('h1')).fontFamily};})()`,awaitPromise:true,returnByValue:true});
  results.push(result.result.value);if(result.result.value.scroll>width)throw new Error(`Horizontal overflow at ${width}`);
  if((width===1440||width===390)&&step===0){const screenshot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(join(directory,`${width}.png`),Buffer.from(screenshot.data,'base64'));}

 }
 console.log(JSON.stringify({viewports:results,screenshots:directory},null,2));
}finally{socket?.close();chrome.kill();server.close();}
