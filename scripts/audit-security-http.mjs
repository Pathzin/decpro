import {readFileSync} from './source-files.mjs';
// Local production-server checks only. No login, uploads or remote mutations.
import assert from 'node:assert/strict';
import {writeFileSync,mkdtempSync} from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const origin=process.env.AUDIT_ORIGIN||'http://127.0.0.1:3100';
assert.ok(['127.0.0.1','localhost'].includes(new URL(origin).hostname),'Only a local fixture server is allowed');
for(const path of ['/admin','/admin/entrar','/admin/verificacao','/admin/empresas/example']){const response=await fetch(origin+path,{redirect:'manual'});assert.equal(response.status,404);assert.equal(response.headers.get('location'),null);assert.ok(!(await response.text()).includes('sitedoamor'));}
const protectedPaths=['/assistente','/conta/privacidade','/conta/privacidade/exportar','/cliente/assistente','/cliente/privacidade','/daniel/olimbo@@/decpro22/privacidade','/dashboard','/clientes','/eventos','/acervo','/fornecedores','/orcamentos','/financeiro','/calendario','/configuracoes','/cliente','/cliente/gastos','/cliente/favoritos','/cliente/conversas','/conversas','/perfil-publico','/profissional','/planos','/onboarding','/aguardando-liberacao','/acesso-bloqueado','/daniel/olimbo@@/decpro22','/daniel/olimbo@@/decpro22/empresas','/daniel/olimbo@@/decpro22/usuarios','/daniel/olimbo@@/decpro22/clientes','/daniel/olimbo@@/decpro22/financeiro','/daniel/olimbo@@/decpro22/liberacoes','/daniel/olimbo@@/decpro22/relatorios','/daniel/olimbo@@/decpro22/conta','/daniel/olimbo@@/decpro22/providers','/daniel/olimbo@@/decpro22/marketplace','/daniel/olimbo@@/decpro22/categorias','/daniel/olimbo@@/decpro22/verificacao'];
const routes=[];
for(const path of protectedPaths){const response=await fetch(origin+path,{redirect:'manual'});assert.ok([303,307,308].includes(response.status),`Private route: ${path}`);assert.ok(response.headers.get('location')?.includes(path.startsWith('/daniel/olimbo@@/decpro22')?'/daniel/olimbo@@/decpro22/entrar':'/entrar'));assert.match(response.headers.get('cache-control'),/private/);assert.match(response.headers.get('cache-control'),/no-store/);routes.push({path,status:response.status,privateNoStore:true});}
const one=await fetch(origin,{headers:{'x-nonce':'attacker-fixture','Content-Security-Policy':"script-src * 'unsafe-inline'"}}),html=await one.text();
const two=await fetch(origin),policy=one.headers.get('content-security-policy');
assert.match(policy,/frame-ancestors 'none'/);assert.ok(!policy.includes('unsafe-eval'));assert.ok(!policy.includes('attacker-fixture'));assert.notEqual(policy,two.headers.get('content-security-policy'));
const nonce=policy.match(/'nonce-([^']+)'/)[1];
const scriptTags=[...html.matchAll(/<script\b[^>]*>/g)].map(m=>m[0]);assert.ok(scriptTags.length);assert.ok(scriptTags.every(tag=>tag.includes(`nonce="${nonce}"`)));
assert.equal(one.headers.get('x-frame-options'),'DENY');assert.equal(one.headers.get('x-content-type-options'),'nosniff');assert.ok(one.headers.get('referrer-policy'));assert.ok(one.headers.get('permissions-policy'));assert.ok(one.headers.get('strict-transport-security'));
const robots=await(await fetch(origin+'/robots.txt')).text();assert.ok(!robots.includes('olimbo'));
const health=await fetch(origin+'/api/health');assert.deepEqual(await health.json(),{status:'ok'});assert.match(health.headers.get('cache-control'),/no-store/);
for(const path of ['/privacidade','/termos']){const response=await fetch(origin+path);assert.equal(response.status,200);assert.ok((await response.text()).includes('revis'));}
const configs=[];
for(const path of ['/.env','/.env.local','/.git/config','/package-lock.json','/supabase/migrations/202610070009_decpro_security.sql','/backup.sql','/debug.log']){const response=await fetch(origin+path);assert.equal(response.status,404);configs.push({path,status:404});}
const manifest=JSON.parse(readFileSync('.next/server/server-reference-manifest.json','utf8'));
const action=Object.entries(manifest.node).find(([,value])=>Object.keys(value.workers).some(worker=>worker.includes('decpro22/entrar')))?.[0];assert.ok(action);
const csrf=await fetch(origin+'/daniel/olimbo@@/decpro22/entrar',{method:'POST',headers:{origin:'https://untrusted.example.test','Next-Action':action,'Content-Type':'application/json'},body:'[{},{}]'});
assert.ok([400,403,500].includes(csrf.status));const csrfBody=await csrf.text();assert.ok(!csrfBody.includes('at adminLogin'));assert.ok(!csrfBody.includes(process.cwd()));
const directory=mkdtempSync(join(tmpdir(),'decpro-security-chrome-'));
const browser=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9232',`--user-data-dir=${directory}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;const browserChecks=[];const violations=[];
try{
 let pages;for(let i=0;i<50;i++){try{pages=await(await fetch('http://127.0.0.1:9232/json')).json();break;}catch{await new Promise(r=>setTimeout(r,100));}}
 socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
 let id=0;const pending=new Map();socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(new Error('Browser protocol error'));else p.resolve(m.result);}else if(m.method==='Log.entryAdded'&&m.params.entry.source==='security')violations.push({source:'security',level:m.params.entry.level});};
 const command=(method,params={})=>new Promise((resolve,reject)=>{const request=++id;pending.set(request,{resolve,reject});socket.send(JSON.stringify({id:request,method,params}));});
 await command('Page.enable');await command('Runtime.enable');await command('Log.enable');
 for(const path of ['/','/entrar','/cadastro','/cadastro/cliente','/daniel/olimbo@@/decpro22/entrar']){
  await command('Page.navigate',{url:origin+path});await new Promise(r=>setTimeout(r,700));
  const result=await command('Runtime.evaluate',{expression:'({title:!!document.querySelector("h1"),scripts:[...document.scripts].every(s=>!!s.nonce),width:innerWidth,scroll:document.documentElement.scrollWidth})',returnByValue:true});
  assert.ok(result.result.value.title);assert.ok(result.result.value.scripts);assert.ok(result.result.value.scroll<=result.result.value.width);
  browserChecks.push({path,contentRendered:true,scriptNonces:true});
  if(path==='/entrar'){
   const button=await command('Runtime.evaluate',{expression:'(()=>{const b=document.querySelector("button[aria-label*=senha]");if(!b)return false;b.click();return true;})()',returnByValue:true});
   if(button.result.value){await new Promise(r=>setTimeout(r,100));const state=await command('Runtime.evaluate',{expression:'document.querySelector("input[name=password]").type',returnByValue:true});assert.equal(state.result.value,'text');}
  }
 }
 assert.equal(violations.length,0,'Browser CSP must preserve application scripts/styles');
}finally{socket?.close();browser.kill();}
const report={scope:'Unauthenticated local next start production build',routes,headers:{csp:true,uniqueNonce:true,allFrameworkScriptNonces:true,frameAncestorsNone:true,nosniff:true,referrerPolicy:true,permissionsPolicy:true,hsts:true},configs,csrf:{crossOriginRejected:true,status:csrf.status,productionStackHidden:true},browserChecks,cspViolations:violations.length};
writeFileSync('docs/SECURITY-HTTP.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
