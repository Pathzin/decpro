// Public landing only, real local production render. No login or remote writes.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const origin='http://127.0.0.1:3100';
const directory=mkdtempSync(join(tmpdir(),'decpro-landing-ui-'));
const chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9234',`--user-data-dir=${directory}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
try{
 let pages;
 for(let i=0;i<50;i++){try{pages=await(await fetch('http://127.0.0.1:9234/json')).json();break;}catch{await new Promise(r=>setTimeout(r,100));}}
 socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
 let id=0;const pending=new Map();
 socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id){const request=pending.get(message.id);pending.delete(message.id);if(message.error)request.reject(new Error(message.error.message));else request.resolve(message.result);}};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const request=++id;pending.set(request,{resolve,reject});socket.send(JSON.stringify({id:request,method,params}));});
 await command('Page.enable');const results=[];
 for(const width of [1440,1280,1024,768,390,360]){
  await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<700});
  await command('Page.navigate',{url:origin});
  for(let i=0;i<60;i++){const ready=await command('Runtime.evaluate',{expression:'!!document.querySelector("footer")',returnByValue:true});if(ready.result.value)break;await new Promise(r=>setTimeout(r,100));}
  const result=await command('Runtime.evaluate',{expression:`(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(image=>image.complete?Promise.resolve():new Promise(resolve=>{image.onload=resolve;image.onerror=resolve})));return {width:innerWidth,scroll:document.documentElement.scrollWidth,heading:document.querySelector('h1')?.textContent,titleFont:getComputedStyle(document.querySelector('h1')).fontFamily,brokenImages:[...document.images].filter(i=>!i.naturalWidth).length,brokenAnchors:[...document.querySelectorAll('a[href^="#"]')].filter(a=>!document.getElementById(a.hash.slice(1))).length,links:[...new Set([...document.querySelectorAll('a')].map(a=>a.getAttribute('href')))]};})()`,awaitPromise:true,returnByValue:true});
  const value=result.result.value;assert.ok(value.heading?.includes('Mais tempo para criar'));assert.ok(value.scroll<=width,`Overflow at ${width}`);assert.equal(value.brokenImages,0);assert.equal(value.brokenAnchors,0);results.push(value);
  if(width===1440||width===390){const screenshot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});writeFileSync(join(directory,`${width}.png`),Buffer.from(screenshot.data,'base64'));}
  if(width<=768){await command('Runtime.evaluate',{expression:'document.querySelector("header details").open=true'});const opened=await command('Runtime.evaluate',{expression:'document.documentElement.scrollWidth',returnByValue:true});assert.ok(opened.result.value<=width);}
 }
 for(const path of ['/entrar','/cadastro','/planos','/cliente']){const response=await fetch(origin+path,{redirect:'manual'});assert.ok([200,303,307,308].includes(response.status),path);}
 console.log(JSON.stringify({viewports:results,screenshots:directory},null,2));
}finally{socket?.close();chrome.kill();}
