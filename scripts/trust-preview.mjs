import {readFileSync,existsSync} from './source-files.mjs';
// Real components with synthetic read-only fixtures; no Supabase connection.

import { createRequire } from 'node:module';
import { posix } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderContractPreview } from './contract-preview.mjs';
const nativeRequire=createRequire(import.meta.url);
export const trustPreviewKinds=['listing','profile','review','settings','settings_expanded','calendar','verification','moderation','contract_date','contract_service','recommendations'];
export async function renderTrustPreview(kind='listing',empty=false){
 if(kind==='contract_date'||kind==='contract_service')return renderContractPreview(kind==='contract_date'?'new':'service',empty);
 const cache=new Map(),id='40000000-0000-4000-8000-000000000001',org='10000000-0000-4000-8000-000000000001';
 const trust={rating:empty?null:4.9,review_count:empty?0:37,distribution:{1:0,2:0,3:0,4:4,5:33},verified:!empty,document_verified:!empty,email_verified:false,phone_verified:false,completed_events:empty?0:28,response_sample:empty?0:20,response_rate:empty?null:95,response_hours:empty?null:1.8,verification_status:'verified',date:'2035-11-14',availability:'available'};
 const profile={id,organization_id:org,owner_user_id:id,professional_name:'Profissional de teste',company_name:'Ateliê de teste',category_id:'decorator',category_name:'Decoração',description:'Projetos feitos com cuidado para celebrar histórias, com planejamento, flores e peças selecionadas para cada ambiente.',city:'Assis',state:'SP',starting_price:2500,availability:'available',avatar_path:null,cover_path:null,experience_years:8,phone:null,whatsapp:null,opening_hours:'Segunda a sexta, das 9h às 18h',schedule_enabled:true,daily_capacity:2,minimum_notice_days:7,off_weekdays:[0],event_types:['Casamento'],active:true,trust,date_availability:'available',search_date:'2035-11-14'};
 const reviews=empty?[]:[{id,rating:5,comment:'Um trabalho cuidadoso do começo ao fim, com atenção aos detalhes e pontualidade.',created_at:'2026-10-08',reply:'Obrigada pela confiança! Foi especial participar deste momento.',verified:true,status:'active',reply_hidden:false},{id:id.replace(/1$/,'2'),rating:4,comment:'A montagem ficou bonita. Gostaria de uma comunicação mais frequente durante o planejamento.',created_at:'2026-10-07',reply:null,verified:true,status:'active'}];
 const verification={id,provider_id:id,professional_name:profile.professional_name,company_name:profile.company_name,category_name:'Decoração',document_path:null,status:'pending',private_note:'Solicitação de análise da apresentação profissional.',created_at:'2026-10-08',review_note:null};
 const report={id,review_id:id,rating:4,comment:reviews[1]?.comment||'Experiência da cliente.',reply:'Resposta do profissional.',company_name:profile.company_name,target:'review',reason:'other',note:'Solicitação de revisão do conteúdo.',created_at:'2026-10-08'};
 const profileClient={full_name:'Cliente de teste',city:'Assis',state:'SP',event_date:'2035-11-14',budget:20000};
 const result=name=>name==='provider_profiles'?[profile]:name==='provider_reviews'?reviews:name==='provider_verification_requests'?[verification]:name==='provider_service_areas'?[{city:'Assis',state:'SP'},{city:'Palmital',state:'SP'}]:name==='provider_categories'?[{id:'decorator',name:'Decoração'}]:[];
 const supabase={from(table){let single=false;const query=new Proxy({},{get(_,name){if(name==='then')return resolve=>{const rows=result(table);resolve({data:single?(rows[0]||null):rows,count:rows.length,error:null});};return (...args)=>{void args;if(name==='single'||name==='maybeSingle')single=true;return query;};}});return query;},storage:{from(){return {createSignedUrls:async()=>({data:[],error:null}),createSignedUrl:async()=>({data:null,error:null})};}}};
 const workspace={supabase,user:{id,user_metadata:{full_name:'Profissional de teste'}},fullName:'Profissional de teste',organization:{id:org,name:profile.company_name,status:'active'},profile:profileClient};
 const rpc=async(_supabase,name)=>name==='decpro_contract_document'?{state:'legacy'}:name==='decpro_partnerships_page'?{total:0,rows:[]}:name==='decpro_provider_trust'?trust:name==='decpro_provider_reviews_page'?{total:reviews.length,rows:reviews}:name==='decpro_provider_schedule_page'?{total:3,rows:[{date:'2035-11-14',occupied:1,availability:'available',reason:null,note:null},{date:'2035-11-15',occupied:0,availability:'unavailable',reason:'vacation',note:'Motivo privado de teste.'},{date:'2035-11-16',occupied:0,availability:'unknown',reason:null,note:null}]}:{};
 function load(file){if(cache.has(file))return cache.get(file);const exports={},javascript=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(javascript,{exports,URLSearchParams,URL,Date,Intl,require:name=>{
   if(name==='server-only')return {};
   if(name==='react'&&file==='src/components/events/recommendations.tsx')return {...React,useState:initial=>React.useState(initial&&typeof initial==='object'&&'rows' in initial?{total:2,rows:[{...profile,partner:false},{...profile,id:id.replace(/1$/,'2'),company_name:'Parceiro indisponível',date_availability:'unavailable',partner:true}]}:initial)};
   if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>React.createElement('a',{...props,prefetch:undefined},children)};
   if(name==='next/navigation')return {useSearchParams:()=>new URLSearchParams(),useRouter:()=>({refresh(){},push(){}}),usePathname:()=>kind==='verification'?'/daniel/olimbo@@/decpro22/verificacoes':'/cliente',redirect:()=>{throw new Error('Unexpected fixture redirect');},notFound:()=>{throw new Error('Unexpected fixture 404');}};
   if(name==='@/lib/category-access')return {resolveCategoryCapabilities:async()=>({category:'ceremonial',capabilities:['services','proposals','contracts','finance','calendar','partnerships','global_planning'],fields:[]})};
   if(name==='@/lib/marketplace/data')return {clientIdentity:async()=>workspace,discover:async()=>({workspace,total:empty?0:2,rows:empty?[]:[profile,{...profile,id:id.replace(/1$/,'2'),professional_name:'Outro profissional',company_name:'Studio de teste',trust:{...trust,verified:false},date_availability:'unknown'}]}),rpc,images:async()=>new Map(),text:(s,k)=>s[k]||'',page:s=>Math.max(1,Number(s.page)||1),money:n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n),date:n=>n?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo'}).format(new Date(n.length===10?n+'T12:00:00Z':n)):'—'};
   if(name==='@/lib/admin')return {requireAdmin:async()=>workspace};
   if(name==='@/lib/admin-sensitive')return {requireSensitiveAdmin:async()=>workspace};
   if(name==='@/lib/admin-data')return {adminRpc:async(name)=>name==='decpro_admin_moderation_audit'?[]:({total:empty?0:1,rows:empty?[]:kind==='verification'?[verification]:[report]}),pageNumber:()=>1,value:(s,k)=>s[k]||''};
   if(name.startsWith('@/app/'))return new Proxy({},{get:()=>async()=>({})});
   if(name.endsWith('.module.css')){const prefix=name.includes('admin.module')?'admin':name.includes('wizard.module')?'wizard':'portal';return {__esModule:true,default:new Proxy({},{get:(_,key)=>prefix+'_'+key})};}
   if(name.startsWith('@/')||name.startsWith('./')){const path=name.startsWith('@/')?'src/'+name.slice(2):posix.join(posix.dirname(file),name);return load(existsSync(path+'.tsx')?path+'.tsx':path+'.ts');}
   return nativeRequire(name);
  }},{filename:file});cache.set(file,exports);return exports;
 }
 async function settle(element){if(!React.isValidElement(element))return element;if(typeof element.type==='function'&&element.type.constructor.name==='AsyncFunction')return settle(await element.type(element.props));if(element.props.children!==undefined)return React.cloneElement(element,{},...(await Promise.all(React.Children.toArray(element.props.children).map(settle))));return element;}
 let element;
 if(kind==='listing')element=await load('src/components/marketplace/providers.tsx').ProviderListing({search:{event_date:'2035-11-14'},category:'decorator',title:'Profissionais para seu evento',path:'/cliente/decoradoras'});
 else if(kind==='profile')element=await load('src/components/marketplace/provider-profile.tsx').ProviderProfile({id,search:{}});
 else if(kind==='review')element=React.createElement(load('src/components/marketplace/trust.tsx').ReviewForm,{contractId:id});
 else if(kind==='verification'||kind==='moderation')element=await load('src/components/admin/trust-console.tsx').TrustConsole({kind:kind==='verification'?'verification':'reviews',params:{}});
 else if(kind==='calendar')element=await load('src/components/marketplace/provider-trust-settings.tsx').ProviderCalendar({supabase,id,path:'/calendario'});
 else if(kind==='recommendations')element=React.createElement(load('src/components/events/recommendations.tsx').Recommendations,{category:'decorator',city:'Assis',state:'SP',budget:'5000',eventDate:'2035-11-14',onSelect(){}});
 else element=await load('src/components/marketplace/provider-trust-settings.tsx').ProviderTrustSettings({supabase,id,path:'/perfil-publico'});
 if(['verification','moderation'].includes(kind)){const {AdminShell}=load('src/components/admin/admin-shell.tsx');element=React.createElement(AdminShell,{name:'Administrador de teste',metrics:{active:0,companies:0,users:0,ready:0,clients:0,revenue:0,pending:0}},element);}
 else if(['settings','settings_expanded','calendar','recommendations'].includes(kind)){const {WorkspaceShell}=load('src/components/workspace/shell.tsx');element=React.createElement(WorkspaceShell,{workspace,title:kind==='calendar'?'Calendário':kind==='recommendations'?'Encontrar profissional':'Confiança e disponibilidade',description:'Agenda real e informações comprovadas para suas clientes.'},element);}
 else {const {PortalShell}=load('src/components/marketplace/portal-shell.tsx');element=React.createElement(PortalShell,{name:'Cliente de teste',city:'Assis',state:'SP'},element);}
 return renderToStaticMarkup(await settle(element));
}
