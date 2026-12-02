import {readFileSync,existsSync} from './source-files.mjs';
// Actual portal pages and components, with read-only synthetic data adapters.

import { createRequire } from 'node:module';
import { posix } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const native = createRequire(import.meta.url);
export const portalPreviewKinds = ['home','conversations','planning','expenses','favorites','settings','sites','proposals','privacy'];
export async function renderClientPortal(kind, categories, options = {}) {
  const id = '40000000-0000-4000-8000-000000000001';
  const profile = { user_id: id, full_name: 'Daniel de Oliveira', city: 'Cândido Mota', state: 'SP', budget: 30000, phone: '11999999999', event_date: '2035-11-15', event_type: 'Casamento', guests: 120 };
  const summary = { budget: 30000, contracted: 16000, paid: 6000, due: 10000, remaining: 14000 };
  const eventSummary = { total: 12, completed: 7, pending: 5, overdue: 1, skipped: 0, progress: 58, days_to_event: 30, guests: { confirmed: 96 } };
  const event = { id, name: 'Casamento · cerimônia e recepção', event_date: profile.event_date, event_type: profile.event_type, summary: eventSummary };
  const provider = { id, professional_name: 'Mariana Silva', company_name: 'Estúdio de Fotografia · Cândido Mota', category_id: 'photographer', category_name: 'Fotógrafos', city: profile.city, state: 'SP', starting_price: 2400, avatar_path: null, cover_path: null, trust: { rating: null, review_count: 0, verified: false, response_hours: null, response_rate: null, completed_events: 0 }, date_availability: 'unknown', search_date: null };
  const rows = options.empty || kind === 'empty' ? [] : options.providers || [provider, { ...provider, id: id.slice(0,-1)+'2', professional_name: 'Pedro Souza', company_name: 'Histórias em Imagens', starting_price: null }];
  const search = options.search || {};
  const calls = options.calls || [];
  const categorySlug=options.categorySlug||'fotografos';
  const pathname = kind === 'home' ? '/cliente' : kind === 'category' ? '/cliente/explorar/'+categorySlug : '/cliente/' + ({explore:'explorar',empty:'explorar',conversations:'conversas',planning:'planejamento',expenses:'gastos',favorites:'favoritos',settings:'configuracoes',sites:'sites',proposals:'propostas',privacy:'privacidade'}[kind] || kind);
  const queryRows = {privacy:[{id, request_type:'export', status:'pending', response:null}], sites:[event]};
  const query = new Proxy({}, { get(_,key) { if(key==='then') return resolve=>resolve({data:queryRows[kind]||[],error:null,count:1}); return ()=>query; } });
  const supabase = { from:()=>query, rpc:async()=>({data:{total:1,rows:[event]},error:null}) };
  async function rpc(_supabase,name,args) {
    calls.push({name,args});
    if(name==='decpro_client_summary')return summary;
    if(name==='decpro_upcoming_client_payments')return options.empty?[]:[{id,description:'Fotografia do evento — parcela final',next_due:'2035-10-15'}];
    if(name==='decpro_planning_dashboard')return {next_event:event,upcoming:[{id,title:'Confirmar os horários de montagem',description:'Confirmar os horários',due_date:'2035-10-15',event_id:id}],overdue_tasks:1,events_pending:1,appointments:[{id,title:'Alinhamento com os fornecedores',appointment_date:'2035-10-16',appointment_time:'14:00'}]};
    if(name==='decpro_planning_events_page')return {total:1,rows:[event]};
    if(name==='decpro_conversation_list')return {total:options.empty?0:1,rows:options.empty?[]:[{id,company_name:provider.company_name,full_name:provider.professional_name,last_message:'Podemos conversar sobre os horários e os detalhes do seu evento.',updated_at:'2026-10-12T12:00:00Z',unread:2}]};
    if(name==='decpro_client_expenses_page')return {total:2,rows:[{id:id.slice(0,-1)+'2',source_kind:'accepted_proposal',title:'Decoração e ambientação',company_name:'Ateliê de Eventos',total:8000,paid:0,status:'accepted'},{id,source_kind:'portal',title:'Fotografia · cerimônia e recepção',status:'confirmed',company_name:provider.company_name,total:8000,deposit_amount:6000,paid:6000,reported:0,final_due_date:'2035-10-15',next_due:'2035-10-15'}]};
    if(name==='decpro_contract_page')return {total:1,rows:[{id,title:'Fotografia · cerimônia e recepção',description:'Cobertura do evento',status:'confirmed',company_name:provider.company_name,total:16000,deposit_amount:6000,paid:6000,reported:0,final_due_date:'2035-10-15',next_due:'2035-10-15'}]};
    return {total:0,rows:[]};
  }
  const cache = new Map();
  function load(file) {
    if(cache.has(file))return cache.get(file);
    const exports={};cache.set(file,exports);
    const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
    vm.runInNewContext(code,{exports,Date,Intl,URL,URLSearchParams,Map,Set,Object,process:{env:{}},require(name){
      if(name==='server-only')return {};
      if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,prefetch,...props})=>{void prefetch;return React.createElement('a',{...props,prefetch:undefined},children)}};
      if(name==='next/image')return {__esModule:true,default:({src,alt,width,height})=>React.createElement('img',{src,alt,width,height})};
      if(name==='next/navigation')return {usePathname:()=>pathname,useSearchParams:()=>new URLSearchParams(search),useRouter:()=>({replace(){},push(){}}),notFound(){throw Error('Not found')},redirect(path){throw Error('Redirect: '+path)}};
      if(name==='@/lib/auth')return {requireIdentity:async()=>({supabase,user:{id}})};
      if(name==='@/lib/marketplace/categories')return {loadCategories:async()=>{calls.push({name:'category_catalog'});return categories},categoryOptions:async()=>categories};
      if(name==='@/lib/commercial/data')return {proposalPage:async()=>({total:1,rows:[{id,title:'Proposta · decoração e ambientação',company:'Ateliê de Eventos',proposal_state:'sent',expires_on:'2035-10-30',total:8000}]})};
      if(name==='@/lib/marketplace/data')return {clientIdentity:async()=>({profile,supabase}),rpc,discoverPreview:async()=>{calls.push({name:'discover_preview'});return {total:rows.length,rows:rows.slice(0,2),workspace:{profile,supabase}}},discover:async()=>{calls.push({name:'discover'});return {total:rows.length,rows,workspace:{profile,supabase}}},images:async()=>options.images||new Map(),money:value=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value),date:value=>value?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo'}).format(new Date(value.length===10?value+'T12:00Z':value)):'—',page:()=>1,text:(s,key)=>s[key]||''};
      if(name.startsWith('@/app/')&&name.includes('actions'))return new Proxy({},{get:()=>async()=>({})});
      if(name.endsWith('.module.css')){const prefix=posix.basename(name).replace('.module.css','').replace('category-discovery','category');return {__esModule:true,default:new Proxy({},{get:(_,key)=>prefix+'_'+key})};}
      if(name.startsWith('@/')||name.startsWith('.')){const path=name.startsWith('@/')?'src/'+name.slice(2):posix.join(posix.dirname(file),name);return load(['.tsx','.ts'].map(ext=>path+ext).find(existsSync));}
      return native(name);
    }},{filename:file});return exports;
  }
  async function settle(element) {
    if(!React.isValidElement(element))return element;
    if(typeof element.type==='function'&&element.type.constructor.name==='AsyncFunction') {
      const resolved = await settle(await element.type(element.props));
      return React.isValidElement(resolved) ? React.cloneElement(resolved, {key:element.key}) : resolved;
    }
    const props={};
    for(const [key,value] of Object.entries(element.props)) {
      if(React.isValidElement(value))props[key]=await settle(value);
      else if(key==='children'&&value!==undefined)props[key]=await Promise.all(React.Children.toArray(value).map(settle));
    }
    return React.cloneElement(element,props);
  }
  const file=kind==='category'?'src/app/cliente/explorar/[categoria]/page.tsx':kind==='empty'?'src/app/cliente/explorar/page.tsx':kind==='home'?'src/app/cliente/page.tsx':pathname.replace('/cliente/','src/app/cliente/')+'/page.tsx';
  const content=await load(file).default({searchParams:Promise.resolve(search),params:Promise.resolve({categoria:categorySlug})});
  const body=React.createElement(load('src/components/marketplace/portal-shell.tsx').PortalShell,{name:profile.full_name,city:profile.city,state:profile.state},content);
  return renderToStaticMarkup(await settle(body));
}
