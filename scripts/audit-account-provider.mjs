import {readFileSync} from './source-files.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readdirSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {accountPreview,previewKinds,accountInteractiveMarkup,accountInteractiveBrowser} from './account-provider-preview.mjs';
const widths=[360,375,390,412,430,768,1024,1280,1440],evidence=new URL('../docs/audits/account-provider/',import.meta.url);
mkdirSync(evidence,{recursive:true});
const app=process.env.AUDIT_ORIGIN||'http://127.0.0.1:3110',root=await(await fetch(app)).text(),fonts=root.match(/<html[^>]*class="([^"]+)"/)?.[1]||'';
const css=new Map(readdirSync('.next/static/chunks').filter(f=>f.endsWith('.css')).map(f=>['/_next/static/chunks/'+f,readFileSync('.next/static/chunks/'+f,'utf8').replace(/\.([a-zA-Z][\w-]*)-module__[\w-]+?__([\w-]+)/g,(whole,module,cls)=>module.startsWith('google_')||module.startsWith('rufina_')?whole:'.'+module+'_'+cls)]));
const links=[...css.keys()].map(p=>`<link rel="stylesheet" href="${p}">`).join(''),html=new Map();
for(const kind of previewKinds)html.set('/'+kind,await accountPreview(kind));
let identity={id:'client-a',name:'Ana Júlia',role:'cliente'},cleared=0;
const server=createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://fixture');
 if(url.pathname==='/identity'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(identity));}
 if(url.pathname==='/set-identity'){identity={id:url.searchParams.get('id'),name:url.searchParams.get('name'),role:url.searchParams.get('role')};return res.end('ok');}
 if(url.pathname==='/channels-cleared'){cleared++;return res.end('ok');}
 if(url.pathname==='/browser.js'){res.setHeader('Content-Type','text/javascript');return res.end(accountInteractiveBrowser);}
 if(css.has(url.pathname)){res.setHeader('Content-Type','text/css');return res.end(css.get(url.pathname));}
 if(url.pathname.startsWith('/_next/')||url.pathname.startsWith('/branding/')||url.pathname.startsWith('/images/')){const result=await fetch(app+url.pathname);res.setHeader('Content-Type',result.headers.get('Content-Type')||'application/octet-stream');return res.end(Buffer.from(await result.arrayBuffer()));}
 if(url.pathname==='/fixture-image.webp'){res.setHeader('Content-Type','image/svg+xml');return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="500" height="320"><rect width="500" height="320" fill="#e5dcc8"/><text x="40" y="160" fill="#745b32">Cerimônia e recepção</text></svg>');}
 let options,content=html.get(url.pathname);
 if(url.pathname==='/interactive'||url.pathname==='/entrar'){options={mode:url.pathname==='/entrar'?'session':url.searchParams.get('mode')||'fields',identity,serverPath:'/dashboard',clientPath:'/profissional/navegar'};content=accountInteractiveMarkup(options);}
 if(!content){res.statusCode=404;return res.end('Fixture not found');}
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html lang="pt-BR" class="${fonts}"><head><meta name="viewport" content="width=device-width,initial-scale=1">${links}</head><body><div id="root">${content}</div>${options?`<script>window.accountOptions=${JSON.stringify(options).replaceAll('<','\\u003c')}</script><script src="/browser.js"></script>`:''}</body></html>`);
 }catch(e){res.statusCode=500;res.end(e.stack);}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}`,profile=mkdtempSync(join(tmpdir(),'decpro-account-audit-'));
const chrome=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
const views=[],issues=[],interactions=[];
try{
 let port;for(let i=0;i<100;i++){try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{await new Promise(r=>setTimeout(r,100));}}
 assert.ok(port,'Chrome started');const tabs=await(await fetch(`http://127.0.0.1:${port}/json`)).json();socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j});
 let id=0,loaded=0;const pending=new Map();socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Page.loadEventFired')loaded++;if(!m.id)return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const current=++id,timer=setTimeout(()=>reject(Error('Timeout '+method)),20000);pending.set(current,{resolve,reject,timer});socket.send(JSON.stringify({id:current,method,params}));});
 const evaluate=async expression=>{const r=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const wait=async expression=>{for(let i=0;i<100;i++){if(await evaluate(`Boolean(${expression})`))return;await new Promise(r=>setTimeout(r,30));}throw Error('Wait failed: '+expression);};
 const navigate=async path=>{const before=loaded;await command('Page.navigate',{url:origin+path});for(let i=0;i<100&&before===loaded;i++)await new Promise(r=>setTimeout(r,30));await evaluate('document.fonts.ready.then(()=>true)');};
 await command('Page.enable');
 for(const kind of previewKinds)for(const width of widths){
  await command('Emulation.setDeviceMetricsOverride',{width,height:1000,mobile:width<700,deviceScaleFactor:1});await navigate('/'+kind);
  const result=await evaluate(`(()=>{const visible=e=>e.checkVisibility({visibilityProperty:true,contentVisibilityAuto:true}),beyond=[...document.querySelectorAll('main input,main select,main button,main h1,main h2,main h3,main textarea')].filter(visible).filter(e=>{const b=e.getBoundingClientRect();return b.left<0||b.right>innerWidth+2}).map(e=>({tag:e.tagName,text:e.textContent,name:e.name,width:e.getBoundingClientRect().width}));return {width:innerWidth,scroll:document.documentElement.scrollWidth,invalid:document.querySelectorAll('a a,button button,form form').length,beyond,partnershipButtons:[...document.querySelectorAll('button')].map(e=>e.textContent),cards:document.querySelectorAll('.portal_providerCard').length}})()`);
  views.push({kind,...result});if(width===1440)console.log('Responsive:',kind);if(result.scroll>width||result.invalid||result.beyond.length)issues.push({kind,...result});
  if(kind==='provider-profile')assert.equal(await evaluate('document.querySelector("a[href^=tel]")===null'),true);
  if(width===360||width===1440){const shot=await command('Page.captureScreenshot',{format:'png'});writeFileSync(new URL(`${kind}-${width}.png`,evidence),Buffer.from(shot.data,'base64'));}
 }
 writeFileSync(new URL('responsive.json',evidence),JSON.stringify({views,issues},null,2));
 await navigate('/interactive');await wait('window.accountAudit?.ready');await new Promise(r=>setTimeout(r,60));
 const selection=await evaluate(`(()=>{const r=[...document.querySelectorAll('[name=account_choice]')];return r.map(e=>({checked:e.checked,border:getComputedStyle(e.closest('label')).borderColor}))})()`);assert.equal(selection.filter(r=>r.checked).length,1);assert.equal(selection[1].border,'rgba(0, 0, 0, 0)');
 await evaluate('document.querySelector("[name=account_choice][value=client]").click()');await wait('document.querySelector("[name=account_choice][value=client]").checked');
 assert.equal(await evaluate('document.querySelectorAll("[name=account_choice]:checked").length'),1);interactions.push({kind:'radio-exclusive-selection',selection});
 // Chrome paste events exercise React handlers, native validity and caret handling.
 for(const [name,raw,expected]of [['document','52998224725','529.982.247-25'],['document','04252011000110','04.252.011/0001-10'],['phone','+5518991234567','(18) 99123-4567'],['cep','19800000','19800-000'],['uf','sP123','SP'],['money','123456','1.234,56']]){
  await evaluate(`(()=>{const e=document.querySelector('[name=${name}]');e.value='';e.focus()})()`);await command('Input.insertText',{text:raw});const value=await evaluate(`(()=>{const e=document.querySelector('[name=${name}]');return {value:e.value,valid:e.checkValidity(),caret:e.selectionStart}})()`);assert.equal(value.value,expected);assert.equal(value.valid,true);interactions.push({kind:'paste-mask',name,raw,...value});
 }
 await evaluate('document.querySelector("[name=money]").value="";document.querySelector("[name=money]").focus()');
 for(const [digit,expected]of [['1','0,01'],['2','0,12'],['3','1,23'],['4','12,34']]){await command('Input.insertText',{text:digit});assert.equal(await evaluate('document.querySelector("[name=money]").value'),expected);}
 await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});assert.equal(await evaluate('document.querySelector("[name=money]").value'),'1,23');interactions.push({kind:'currency-sequential-typing-and-backspace',passed:true});
 await evaluate('document.querySelector("[name=account_choice][value=client]").focus()');await command('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowUp',code:'ArrowUp',windowsVirtualKeyCode:38});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowUp',code:'ArrowUp',windowsVirtualKeyCode:38});await wait('document.querySelector("[name=account_choice][value=professional]").checked');assert.equal(await evaluate('document.querySelectorAll("[name=account_choice]:checked").length'),1);interactions.push({kind:'keyboard-radio-navigation',passed:true});
 for(const [name,value,valid]of [['full_name',"Maria D'Ávila",true],['full_name','João-Pedro',true],['full_name','João123',false],['document','11111111111',false],['phone','189123',false]]){
  await evaluate(`document.querySelector('[name=${name}]').value='';document.querySelector('[name=${name}]').focus()`);await command('Input.insertText',{text:value});assert.equal(await evaluate(`document.querySelector('[name=${name}]').checkValidity()`),valid);interactions.push({kind:'native-validation',name,value,valid});
 }
 assert.deepEqual(await evaluate('accountAudit.issues'),[]);
 await navigate('/interactive?mode=nav');await wait('window.accountAudit?.ready');await wait('document.querySelector("a[aria-current]")');assert.deepEqual(await evaluate('accountAudit.initialActive'),[]);assert.deepEqual(await evaluate('accountAudit.issues'),[]);
 for(const path of ['/dashboard','/perfil-publico','/eventos','/comercial','/comercial/pipeline','/acervo','/profissional/navegar','/profissional/navegar/'+ '10000000-0000-4000-8000-000000000002','/profissional/parcerias','/financeiro','/calendario','/configuracoes']){
  await evaluate(`accountAudit.navigate(${JSON.stringify(path)})`);await new Promise(r=>setTimeout(r,20));const active=await evaluate('[...document.querySelectorAll(".sidebar > nav a[aria-current]")].map(e=>e.getAttribute("href"))');assert.equal(active.length,1);assert.equal(active[0],path.includes('/comercial')?'/comercial':path.startsWith('/profissional/navegar')?'/profissional/navegar':path);interactions.push({kind:'route',path,active});
 }
 assert.deepEqual(await evaluate('accountAudit.issues'),[]);
 // Real component session change with mocked Auth transport, full document reload.
 for(const target of [{id:'professional-b',name:'João-Pedro',role:'profissional'},{id:'client-a',name:'Ana Júlia',role:'cliente'},{id:'admin-c',name:'Daniel',role:'admin'},{id:'professional-b',name:'João-Pedro',role:'profissional'}]){
  await navigate('/interactive?mode=session');await wait('window.accountAudit?.listenerReady');const previous=identity.id,before=cleared;
  await fetch(origin+'/set-identity?'+new URLSearchParams(target));await evaluate(`accountAudit.emit(${JSON.stringify(target.id)})`);await wait('location.pathname==="/entrar"');await wait(`document.querySelector('[data-private-identity]')?.dataset.privateIdentity===${JSON.stringify(target.id)}`);
  assert.equal(await evaluate('document.querySelector("h1").textContent'),target.name);assert.ok(cleared>before);await wait('window.accountAudit?.listenerReady');assert.deepEqual(await evaluate('accountAudit.issues'),[]);interactions.push({kind:'session-change',previous,current:target.id,channelsCleared:true,fullDocumentReload:true});
 }
 // A peer-tab identity broadcast must also discard this tab's private tree.
 await navigate('/interactive?mode=session');await wait('window.accountAudit?.listenerReady');const target={id:'client-a',name:'Ana Júlia',role:'cliente'},before=cleared;await fetch(origin+'/set-identity?'+new URLSearchParams(target));
 await evaluate(`(()=>{const peer=new BroadcastChannel('decpro-session');peer.postMessage({userId:'client-a'});setTimeout(()=>peer.close(),500)})()`);await wait('location.pathname==="/entrar"');await wait('document.querySelector("h1")?.textContent==="Ana Júlia"');assert.ok(cleared>before);interactions.push({kind:'peer-broadcast-session-change',channelsCleared:true});
 await navigate('/interactive?mode=session');await wait('window.accountAudit?.listenerReady');identity={id:null,name:'Entrar',role:'visitante'};const logoutBefore=cleared;await evaluate('accountAudit.emit(null)');await wait('location.pathname==="/entrar"');await wait('window.accountAudit?.listenerReady');assert.equal(await evaluate('document.querySelector("[data-private-identity]")===null'),true);assert.ok(cleared>logoutBefore);interactions.push({kind:'sign-out',privateTreeDiscarded:true,channelsCleared:true});
 writeFileSync(new URL('browser.json',evidence),JSON.stringify({environment:'Chrome, actual React/components and production CSS/fonts; local synthetic data/Auth adapters, no remote account mutations',viewports:views,interactions,issues},null,2));
 assert.deepEqual(issues,[],'Responsive layouts must remain within viewport');console.log(JSON.stringify({viewports:views.length,interactions:interactions.length,issues:issues.length}));
}finally{socket?.close();chrome.kill();server.close();}
