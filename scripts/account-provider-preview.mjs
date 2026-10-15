import {readFileSync} from './source-files.mjs';
// Actual components with isolated read-only adapters; never use remote credentials.
import React from 'react';
import {renderToStaticMarkup,renderToString} from 'react-dom/server';
import {categoryLoader} from './category-preview.mjs';

import {createRequire} from 'node:module';
import {posix} from 'node:path';
import ts from 'typescript';
const native=createRequire(import.meta.url);
const style=prefix=>({__esModule:true,default:new Proxy({},{get:(_,key)=>prefix+'_'+key})});
export const own='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002';
const provider={id:other,professional_name:"Maria D'Ávila",company_name:'Histórias e Celebrações',category_id:'photographer',city:'Assis',state:'SP',description:'Fotografia, encontros e histórias de família. Uma equipe que acompanha cada detalhe da celebração.',starting_price:2500,active:true,experience_years:8,opening_hours:'Segunda a sexta, 9h–18h',avatar_path:null,cover_path:null,public_slug:'historias',public_discovery:true,public_phone:false,public_whatsapp:false,schedule_enabled:true,daily_capacity:1,minimum_notice_days:0,off_weekdays:[]};
const trust={rating:4.8,review_count:8,verified:true,document_verified:false,verification_status:'verified',distribution:{5:6,4:2},availability:'unknown',completed_events:12,response_sample:0,response_rate:null,response_hours:null};
const presentation={team_about:'Maria — fotografia. João-Pedro — direção de arte.',commercial_email:null,public_address:null,website:'https://example.test'};
const portfolio=[{id:'image-1',image_path:'/fixture-image.webp',caption:'Cerimônia e recepção'}];
export const previewKinds=['choice','professional-signup','client-signup','profile-editor','browse','provider-profile','received','sent','accepted','empty'];
export async function accountPreview(kind,search={}){
 const rows=Array.from({length:12},(_,i)=>({...provider,id:i===0?other:`10000000-0000-4000-8000-${String(i+2).padStart(12,'0')}`,company_name:i%2?'Histórias e Celebrações — Fotografia e Filme de Casamentos':'Estúdio de Fotografia e Produção Audiovisual',trust}));
 const supabase={from(table){let single=false;const q=new Proxy({},{get(_,key){if(key==='then')return (resolve,reject)=>Promise.resolve({data:single?(table==='provider_categories'?{name:'Fotografia',display_name:'Fotógrafos'}:provider):table==='provider_portfolio'?portfolio:table==='provider_service_areas'?[{city:'Assis',state:'SP'}]:[],count:table==='provider_portfolio'?1:0,error:null}).then(resolve,reject);return()=>{if(key==='single'||key==='maybeSingle')single=true;return q;};}});return q;}};
 const w={supabase,user:{id:own},fullName:'João-Pedro Silva',provider:{...provider,id:own},profile:{event_date:null}};
 const rpc=async(_s,name,args)=>name==='decpro_provider_contact'?{phone:'18999999999',public_phone:false,public_whatsapp:false}:name==='decpro_browse_providers'?{total:28,rows}:name==='decpro_provider_trust'?trust:name==='decpro_provider_reviews_page'?{total:0,rows:[]}:name==='decpro_provider_presentation'?{...presentation,...(args?.p_edit?{commercial_email:'privado@example.test',public_address:'Rua das Flores, 125'}:{})}:name==='decpro_provider_schedule_page'?{total:0,rows:[]}:name==='decpro_partnerships_page'?{total:kind==='empty'?0:1,rows:kind==='empty'?[]:[{...provider,other,id:'request-fixture',trust}]}:{};
 const load=categoryLoader({
  '../signup.module.css':style('signup'),'./account-choice.module.css':style('account-choice'),'./portal.module.css':style('portal'),'@/components/marketplace/portal.module.css':style('portal'),'./growth.module.css':style('growth'),
  '@/lib/marketplace/managed-provider':{managedProvider:async()=>w},'@/lib/marketplace/provider-access':{providerIdentity:async()=>w},
  '@/lib/marketplace/categories':{categoryOptions:async()=>[{id:'photographer',name:'Fotógrafos',active:true},{id:'florist',name:'Flores',active:true}]},
  '@/lib/marketplace/data':{clientIdentity:async()=>w,rpc,images:async()=>new Map([['/fixture-image.webp','/fixture-image.webp']]),money:value=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value),date:value=>value||'',page:()=>1,text:(s,k)=>s[k]||''},
  '@/lib/workspace/images':{thumbnailPath:path=>path},
 });
 let content;
 if(kind==='choice')content=React.createElement('main',{className:'auth-form',style:{maxWidth:680,margin:'auto',padding:24}},React.createElement('h1',null,'Crie sua conta'),React.createElement(load('src/components/account-choice.tsx').AccountChoice));
 else if(kind==='professional-signup')content=load('src/app/cadastro/decoradora/page.tsx').default();
 else if(kind==='client-signup')content=await load('src/app/cadastro/cliente/page.tsx').default({searchParams:Promise.resolve({})});
 else if(kind==='profile-editor')content=await load('src/components/marketplace/provider-editor.tsx').ProviderEditor({supabase,provider:{...provider,id:own},path:'/perfil-publico'});
 else if(kind==='browse')content=await load('src/app/profissional/navegar/page.tsx').default({searchParams:Promise.resolve(search)});
 else if(kind==='provider-profile')content=await load('src/components/marketplace/provider-profile.tsx').ProviderProfile({id:other,search,audience:'professional'});
 else content=await load('src/components/marketplace/partnerships.tsx').Partnerships({search:{tab:kind==='empty'?'received':kind,...search}});
 // Server component subtrees are resolved before static React rendering.
 async function settle(node){if(node==null||typeof node!=='object')return node;if(Array.isArray(node))return Promise.all(node.map(async(child,i)=>{const settled=await settle(child);return React.isValidElement(settled)&&settled.key==null?React.cloneElement(settled,{key:'fixture-'+i}):settled;}));if(typeof node.type==='function'&&node.type.constructor.name==='AsyncFunction')return settle(await node.type(node.props));return React.cloneElement(node,{...node.props,...('children'in node.props?{children:await settle(node.props.children)}:{})});}
 if(!['choice','professional-signup','client-signup'].includes(kind))content=React.createElement(load('src/components/workspace/shell.tsx').WorkspaceShell,{workspace:{...w,organization:{name:'Ateliê de Histórias'}},title:kind==='profile-editor'?'Perfil público':'Rede profissional'},content);
 return renderToStaticMarkup(await settle(content));
}

const files=['src/components/ui/intent-link.tsx','src/components/account-choice.tsx','src/components/registration-input.tsx','src/lib/registration-fields.ts','src/components/session-boundary.tsx','src/components/sidebar.tsx','src/components/workspace/context-navigation.tsx','src/components/marketplace/professional-navigation.tsx','src/components/brand.tsx','src/components/icon.tsx'];
const sources={};
for(const file of files)sources[file]=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText.replace(/require\("(\.[^"]+)"\)/g,(_,p)=>'require('+JSON.stringify(posix.join(posix.dirname(file),p))+')');
for(const [name,file]of Object.entries({react:'react/cjs/react.development.js','react/jsx-runtime':'react/cjs/react-jsx-runtime.development.js','react-dom':'react-dom/cjs/react-dom.development.js','react-dom/client':'react-dom/cjs/react-dom-client.development.js',scheduler:'scheduler/cjs/scheduler.development.js'})){const[pkg,...path]=file.split('/');sources[name]=readFileSync(new URL(path.join('/'),'file://'+native.resolve(pkg+'/package.json').replaceAll('\\','/')),'utf8');}
function interactiveTree(load,R,options){
 const el=R.createElement;
 if(options.mode==='session')return el(load('src/components/session-boundary.tsx').SessionBoundary,{userId:options.identity.id},el('main',{'data-private-identity':options.identity.id},el('h1',null,options.identity.name),el('p',null,options.identity.role)));
 if(options.mode==='nav')return el('main',null,el(load('src/components/sidebar.tsx').Sidebar,{fullName:'João-Pedro',organizationName:'Ateliê'}),el(load('src/components/marketplace/professional-navigation.tsx').ProfessionalNavigation),el(load('src/components/workspace/context-navigation.tsx').ContextNavigation));
 return el('main',{className:'auth-form',style:{maxWidth:680,margin:'auto',padding:24}},el('h1',null,'Cadastro'),el(load('src/components/account-choice.tsx').AccountChoice),el('form',null,...['document','phone','cep','uf','money'].map(mask=>el('label',{key:mask},mask,el(load('src/components/registration-input.tsx').RegistrationInput,{mask,name:mask}))),el('label',null,'Nome completo',el('input',{name:'full_name',pattern:load('src/lib/registration-fields.ts').personPattern,required:true})),el('button',{type:'button'},'Continuar')));
}
export function accountInteractiveMarkup(options){const load=categoryLoader({'./account-choice.module.css':style('account-choice'),'./portal.module.css':style('portal'),'next/navigation':{usePathname:()=>options.serverPath||'/dashboard',useRouter:()=>({push(){}})}});return renderToString(interactiveTree(load,React,options));}
export const accountInteractiveBrowser=`
const sources=${JSON.stringify(sources).replaceAll('<','\\u003c')},cache={},process={env:{NODE_ENV:'development'}},options=window.accountOptions;
let route=options.clientPath||options.serverPath||'/dashboard',callbacks=new Set(),authListener;
window.accountAudit={issues:[],initialActive:[...document.querySelectorAll('[aria-current]')].map(a=>a.textContent),navigate(path){route=path;callbacks.forEach(fn=>fn());},emit(id){authListener?.('SIGNED_IN',id?{user:{id}}:null);}};
function require(name){
 if(name==='next/navigation')return {usePathname:()=>require('react').useSyncExternalStore(fn=>{callbacks.add(fn);return()=>callbacks.delete(fn)},()=>route,()=>route),useRouter:()=>({push:path=>accountAudit.navigate(path)})};
 if(name==='next/form')return {__esModule:true,default:({children,...props})=>require('react').createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>require('react').createElement('a',{...props,prefetch:undefined},children)};
 if(name==='next/image')return {__esModule:true,default:({src,alt,width,height})=>require('react').createElement('img',{src,alt,width,height})};
 if(name==='@/lib/supabase/browser')return {browserClient:()=>({removeAllChannels:async()=>{navigator.sendBeacon('/channels-cleared');},auth:{onAuthStateChange:fn=>{authListener=fn;accountAudit.listenerReady=true;return {data:{subscription:{unsubscribe(){authListener=null;}}}}},getUser:async()=>({data:{user:(await(await fetch('/identity')).json())},error:null})}})};
 if(name.startsWith('@/app/'))return {logout:async()=>{}};
 if(name.endsWith('.module.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>(name.includes('account-choice')?'account-choice':'portal')+'_'+key})};
 if(name.startsWith('@/'))name='src/'+name.slice(2);if(!sources[name])name=['.tsx','.ts'].map(ext=>name+ext).find(f=>sources[f])||name;
 if(cache[name])return cache[name].exports;if(!sources[name])throw Error('Missing account fixture module '+name);
 const module={exports:{}};cache[name]=module;new Function('require','module','exports','process',sources[name])(require,module,module.exports,process);return module.exports;
}
const R=require('react'),old=console.error;console.error=(...args)=>{accountAudit.issues.push(args.map(String).join(' '));old(...args)};
require('react-dom/client').hydrateRoot(document.querySelector('#root'),(${interactiveTree.toString()})(require,R,options),{onRecoverableError:e=>accountAudit.issues.push(e.message)});
accountAudit.ready=true;
`;
