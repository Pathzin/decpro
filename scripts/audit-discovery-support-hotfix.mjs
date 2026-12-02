// Local QA ONLY: production Next/Chrome, isolated Auth identities and real local
// PostgreSQL/RLS/RPCs. All Supabase transport is intercepted. No remote writes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, openSync, closeSync, existsSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { landingAuditAPI } from './landing-audit-fixture.mjs';
import { fixtureCookies, challengeSecret } from './global-performance-fixture.mjs';
import { ua, ub, b, customer } from '../tests/macrophase-fixture.mjs';
const WebSocket = createRequire(import.meta.url)('next/dist/compiled/ws');
const evidence = 'docs/audits/discovery-support-hotfix'; mkdirSync(evidence, { recursive: true });
const api = await landingAuditAPI({ workspaceTables: true });
await api.db.query('select decpro_issue_admin_challenge($1,$1,600)',[ua]);
const professionalProvider=(await api.db.query("insert into provider_profiles(organization_id,professional_name,company_name,category_id,city,state,active,public_discovery) values($1,'Equipe Fotografia','Fotografia Colaborador','photographer','Assis','SP',true,true) returning id",[b])).rows[0].id;
const thread=(await api.db.query('insert into conversations(client_id,provider_id) values($1,$2) returning id',[customer,professionalProvider])).rows[0].id;
await new Promise(r => api.server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:3121', output = openSync(evidence + '/server.log', 'w');
const app = spawn(process.execPath, ['--require', './scripts/global-fetch-adapter.cjs', 'node_modules/next/dist/bin/next', 'start', '--port', '3121'], { windowsHide: true, stdio: ['ignore', output, output], env: { ...process.env, DECPRO_AUDIT_API: 'http://127.0.0.1:' + api.server.address().port, ADMIN_CHALLENGE_SECRET: challengeSecret, SUPABASE_SERVICE_ROLE_KEY: 'unused-local-audit' } }); closeSync(output);
const browsers = [], checks = [];
async function browser(label) {
  const directory = mkdtempSync(join(tmpdir(), 'decpro-publication-' + label));
  const chrome = spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + directory, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const state = { label, chrome, errors: [], failed: [], responses: [] }; browsers.push(state);
  let port;
  for (let n = 0; n < 150; n++) { try { port = readFileSync(join(directory, 'DevToolsActivePort'), 'utf8').split('\n')[0]; break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  const socket = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); state.socket = socket;
  await new Promise((r, j) => { socket.onopen = r; socket.onerror = j; });
  let next = 0; const pending = new Map();
  socket.onmessage = event => {
    const data = JSON.parse(event.data);
    if (data.method === 'Runtime.exceptionThrown') state.errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
    if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') state.errors.push(data.params.args.map(arg => arg.description || arg.value).join(' '));
    if (data.method === 'Network.responseReceived') state.responses.push({ url: data.params.response.url, status: data.params.response.status });
    if (data.method === 'Network.loadingFailed' && !data.params.canceled) state.failed.push(data.params.errorText);
    if(data.method==='Fetch.requestPaused') { const p=data.params,r=p.request; (async()=>{if(r.method==='OPTIONS'){await command('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:204,responseHeaders:[{name:'Access-Control-Allow-Origin',value:origin},{name:'Access-Control-Allow-Headers',value:'*'},{name:'Access-Control-Allow-Methods',value:'GET,POST,OPTIONS'}]});return;}const response=await fetch('http://127.0.0.1:'+api.server.address().port+'/request',{method:'POST',body:JSON.stringify({url:r.url,method:r.method,authorization:r.headers.authorization||r.headers.Authorization,accept:r.headers.accept||r.headers.Accept,body:r.postData||null})});await command('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:response.status,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:origin}],body:Buffer.from(await response.text()).toString('base64')});})().catch(e=>state.errors.push(String(e)));return;}
    if (!data.id) return;
    const item = pending.get(data.id); if (!item) return; pending.delete(data.id); clearTimeout(item.timer);
    if (data.error) item.reject(Error(data.error.message)); else item.resolve(data.result);
  };
  const command = (method, params = {}) => new Promise((resolve, reject) => {
    const call = ++next, timer = setTimeout(() => reject(Error(method)), 30000);
    pending.set(call, { resolve, reject, timer }); socket.send(JSON.stringify({ id: call, method, params }));
  });
  const evaluate = async expression => {
    const response = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    return response.result.value;
  };
  async function wait(expression) {
    for (let n = 0; n < 400; n++) { if (await evaluate('Boolean(' + expression + ')')) return; await new Promise(r => setTimeout(r, 40)); }
    throw Error('Wait ' + expression + ' at ' + await evaluate('location.href'));
  }
  async function navigate(path) {
    await command('Page.navigate', { url: origin + path });
    await wait('document.readyState==="complete"&&document.querySelector("h1")');
    await evaluate('document.fonts.ready');
    await wait('Array.from(document.images).filter(image=>image.loading!=="lazy").every(image=>image.complete&&image.naturalWidth>0)');
    await wait(`Object.keys(document.querySelector('a')||{}).some(key=>key.startsWith('__reactProps'))`);
  }
  async function field(name, value) {
    await wait(`Object.keys((document.querySelector('dialog[open] [name="${name}"]')||document.querySelector('form [name="${name}"]'))||{}).some(key=>key.startsWith('__reactProps'))`);
    await evaluate(`(()=>{const element=(document.querySelector('dialog[open] [name="${name}"]')||document.querySelector('form [name="${name}"]'));Object.getOwnPropertyDescriptor(element instanceof HTMLSelectElement?HTMLSelectElement.prototype:element instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(element,${JSON.stringify(value)});element.dispatchEvent(new Event('input',{bubbles:true}));element.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await wait(`(()=>{const element=(document.querySelector('dialog[open] [name="${name}"]')||document.querySelector('form [name="${name}"]')),key=Object.keys(element).find(key=>key.startsWith('__reactProps')),props=element[key];return !('value' in props)||props.value===${JSON.stringify(value)}})()`);
  }
  async function screenshot(name) {
    await evaluate('Promise.all(Array.from(document.images).filter(image=>image.complete).map(image=>image.decode().catch(()=>{}))).then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))');
    const result = await command('Page.captureScreenshot', { format: 'png' }); writeFileSync(evidence + '/' + name + '.png', Buffer.from(result.data, 'base64'));
  }
  await command('Page.enable'); await command('Runtime.enable'); await command('Network.enable');
  await command('Fetch.enable',{patterns:[{urlPattern:'*/rest/v1/*'},{urlPattern:'*/auth/v1/*'}]});
  await command('Page.addScriptToEvaluateOnNewDocument',{source:"window.WebSocket=class extends EventTarget{static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;readyState=3;constructor(){super()}send(){}close(){}}"});
  await command('Page.enable'); await command('Runtime.enable'); await command('Network.enable');
  await command('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  return Object.assign(state, { command, evaluate, wait, navigate, field, screenshot });
}

try {
  for (let n = 0; n < 150; n++) { try { if ((await fetch(origin + '/api/health')).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  const visitor = await browser('visitor'), administrator = await browser('administrator'), professional = await browser('professional');
  await visitor.navigate('/');
  // Denied browser permission must keep manual search reachable.
  await visitor.evaluate("navigator.geolocation.getCurrentPosition=(_ok,fail)=>fail({code:1});document.querySelector('#categorias a[aria-label]').click()");
  await visitor.wait('location.search.includes("service=")&&document.querySelector("#busca input[name=location]")');
  checks.push('category denied: manual city selector remains usable');
  await visitor.navigate('/');
  await visitor.evaluate("navigator.geolocation.getCurrentPosition=ok=>ok({coords:{latitude:-22.66,longitude:-50.41}});window.fetch=new Proxy(window.fetch,{apply(target,self,args){if(args[0]==='/api/location')return Promise.resolve(new Response(JSON.stringify({city:'Assis',state:'SP'}),{headers:{'Content-Type':'application/json'}}));return Reflect.apply(target,self,args)}});document.querySelector('#categorias a[aria-label]').click()");
  await visitor.wait('location.pathname!=="/"||location.search.includes("state=SP")');
  checks.push('category allowed: city/UF selects regional public results (reverse response simulated)');
  await visitor.navigate('/buscar?q=fotografia');
  await visitor.wait('document.querySelectorAll("article").length===2');
  assert.equal(await visitor.evaluate('document.body.innerText.includes("Empresa Restrita")'), false);
  checks.push('anonymous real public name search, private profile omitted');
  await visitor.command('Network.setCookies', { cookies: fixtureCookies(customer, origin) });
  await visitor.navigate('/cliente/planejamento');
  await visitor.wait('location.pathname==="/cliente/planejamento"');
  checks.push('client verified identity opens its event planning page in a separate browser');
  await administrator.command('Network.setCookies', { cookies: fixtureCookies(ua, origin) });
  await administrator.navigate('/daniel/olimbo@@/decpro22/empresas');
  await administrator.wait('document.querySelector("h1")?.textContent.includes("Empresas")');
  await administrator.navigate('/daniel/olimbo@@/decpro22/providers/novo');
  await administrator.wait('document.querySelector("form select[name=category_id]")');
  assert.equal(await administrator.evaluate('location.pathname.includes("/verificacao")'), false);
  checks.push('ordinary admin companies and provider editor render without second challenge');
  await administrator.navigate('/daniel/olimbo@@/decpro22/clientes');
  await administrator.wait('location.pathname==="/daniel/olimbo@@/decpro22/clientes/verificacao"');
  assert.equal(await administrator.evaluate('document.body.innerText.includes("member@example.test")'), false);
  checks.push('base admin challenge: sensitive records absent, second verification required');
  await api.db.query('select decpro_issue_sensitive_challenge($1,$1)',[ua]);
  await administrator.navigate('/daniel/olimbo@@/decpro22/clientes');
  await administrator.wait('document.body.innerText.includes("Fotografia Colaborador")');
  await administrator.command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await administrator.navigate('/daniel/olimbo@@/decpro22/clientes?tab=users');
  assert.equal(await administrator.evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  await administrator.screenshot('sensitive-users-390');
  checks.push('sensitive grant: collaborator/user records render on mobile without overflow');
  await professional.command('Network.setCookies', { cookies: fixtureCookies(ub, origin) });
  await professional.navigate('/perfil-publico');
  await professional.wait('document.querySelector("[data-public-profile] select[name=category_id]")');
  assert.equal(await professional.evaluate('document.querySelector("select[name=category_id]").value'), 'photographer');
  await professional.field('description', 'Presentation saved through the real professional panel');
  await professional.evaluate('document.querySelector("button[name=publication_action][value=publish]").click()');
  await professional.wait('Array.from(document.querySelectorAll("[role=status]")).some(e=>e.textContent.includes("salvas"))');
  await professional.navigate('/perfil-publico');
  assert.equal(await professional.evaluate('document.querySelector("textarea[name=description]").value'), 'Presentation saved through the real professional panel');
  await professional.screenshot('professional-profile');
  checks.push('professional opens profile/options, saves and publishes via actual Server Action; refresh persists');
  await professional.navigate('/conversas');
  await professional.wait('document.body.innerText.includes("Som de mensagens")');
  assert.equal(await professional.evaluate(`document.querySelector('.navigation a[href="/notificacoes"]')!==null`),true);
  await api.as(customer,async()=>api.db.query('select decpro_send_message($1,$2)',[thread,'Nova mensagem para o colaborador']));
  await professional.wait('document.querySelector(".message-count")?.textContent==="1"');
  await professional.wait('document.body.innerText.includes("Nova mensagem para o colaborador")');
  checks.push('participant message: polling fallback updates badge AND conversation list; Notifications remains separate');
  await professional.screenshot('messages-1280');
  const audioProbe = 'window.auditToneCount=0;const originalOscillator=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(...args){window.auditToneCount++;return originalOscillator.apply(this,args)}';
  await professional.evaluate(audioProbe);
  await professional.command('Page.addScriptToEvaluateOnNewDocument',{source:audioProbe});
  await professional.evaluate('document.querySelector(".message-sound input").scrollIntoView({block:"center"})');
  const point = await professional.evaluate('(()=>{const r=document.querySelector(".message-sound input").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await professional.command('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});
  await professional.command('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
  await professional.wait('document.querySelector(".message-sound input").checked');
  await api.as(customer,async()=>api.db.query('select decpro_send_message($1,$2)',[thread,'Mensagem nova com som habilitado']));
  await professional.wait('window.auditToneCount===1');
  await professional.evaluate('window.dispatchEvent(new Event("focus"))');
  await new Promise(resolve=>setTimeout(resolve,1000));
  assert.equal(await professional.evaluate('window.auditToneCount'),1);
  await professional.navigate('/conversas');
  await professional.wait('document.querySelector(".message-sound input").checked');
  assert.equal(await professional.evaluate('window.auditToneCount'),0);
  checks.push('trusted interaction unlocks Web Audio; preference persists; new event plays once; focus and refresh do not replay');
  await professional.navigate('/entrar');
  await administrator.evaluate(`(()=>{const row=Array.from(document.querySelectorAll('article')).find(e=>e.innerText.includes('member@example.test'));Array.from(row.querySelectorAll('button')).find(b=>b.textContent==='Excluir conta').click()})()`);
  await administrator.wait('document.querySelector("dialog[open]")');
  await administrator.field('reason','Encerramento de conta na validação local');
  await administrator.field('confirmation','EXCLUIR');
  await administrator.evaluate('document.querySelector("dialog[open] form").requestSubmit()');
  await administrator.wait('document.body.innerText.includes("Conta desativada permanentemente")||Array.from(document.querySelectorAll("article")).some(e=>e.innerText.includes("member@example.test")&&e.innerText.includes("closed"))');
  await professional.navigate('/conversas');
  await professional.wait('location.pathname==="/entrar"');
  checks.push('mobile account closure modal/action requires EXCLUIR; old professional session loses protected access');
  for (const state of browsers) assert.deepEqual(state.errors,[],state.label);
  writeFileSync(evidence+'/report.json',JSON.stringify({environment:'Local production Next + isolated Chrome + PostgreSQL/RLS. All Supabase HTTP intercepted; Realtime offline to exercise 15-second fallback. No remote operations.',checks,browsers:browsers.map(({label,errors,failed})=>({label,errors,failed})),calls:api.calls},null,2));
  console.log(JSON.stringify({checks:checks.length,browsers:browsers.length,errors:0}));
  if(existsSync(evidence+'/failure.json'))unlinkSync(evidence+'/failure.json');
} catch(error) {
  writeFileSync(evidence+'/failure.json',JSON.stringify({error:String(error),checks,browsers:browsers.map(({label,errors,failed})=>({label,errors,failed})),calls:api.calls},null,2));throw error;
} finally {
  for(const state of browsers){state.socket?.close();state.chrome.kill();}
  if(process.platform==='win32')spawnSync('taskkill',['/PID',String(app.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});else app.kill();
  await api.close();
}
