import {readFileSync} from './source-files.mjs';
// Render actual components with local, synthetic fixtures; no real sessions/RPCs.

import {createRequire} from 'node:module';
import {posix} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const nativeRequire=createRequire(import.meta.url);
export const commercialPreviewKinds=['overview','leads','pipeline','lead','lead_new','proposal_editor','proposal_tenant','proposal_client','request'];
export async function renderCommercialPreview(kind='pipeline',empty=false){
 const cache=new Map(),org='10000000-0000-4000-8000-000000000001',id='20000000-0000-4000-8000-000000000001';
 const stages=[['novo_lead','Novo lead'],['primeiro_contato','Primeiro contato'],['reuniao_marcada','Reunião'],['necessidades','Levantamento'],['orcamento','Orçamento'],['proposta','Proposta enviada'],['negociacao','Negociação'],['fechado','Fechado'],['perdido','Perdido']].map(([id,label])=>({kind:'stage',id,label}));
 const options=[...stages,{kind:'source',id:'Instagram',label:'Instagram'},{kind:'type',id:'Casamento',label:'Casamento'}];
 const leads=empty?[]:[{id,organization_id:org,client_id:id,event_id:null,title:'Casamento da cliente de teste',client_name:'Cliente de teste',source:'Instagram',stage:'novo_lead',estimated_value:18000,event_date:'2030-11-14',city:'Assis',state:'SP',event_type:'Casamento',assigned_to:null,next_contact:null,updated_at:'2026-10-08T12:00:00Z',received_at:null,read_at:null}];
 const lead=leads[0]||{id,title:'Atendimento de teste',stage:'novo_lead'};
 const client={id,full_name:'Cliente de teste',phone:'',email:'fixture@example.test',linked_user_id:null};
 const proposal={quote_id:id,version:1,title:'Uma celebração com significado',description:'Uma composição pensada para celebrar sua história, do primeiro encontro aos detalhes da recepção.',terms:'Montagem no dia do evento, conforme horário combinado. Entrada sugerida após a etapa de contrato.',notes:'As flores e peças serão definidas em conjunto.',expires_on:'2030-12-01',company:'Empresa de teste',professional:'Profissional de teste',client:client.full_name,event:'Casamento de teste',subtotal:14500,discount:1000,total:13500,suggested_deposit:3000,items:[{description:'Cerimônia',quantity:'1',unit_price:'4500',discount:'0',subtotal:4500},{description:'Recepção',quantity:'1',unit_price:'6500',discount:'0',subtotal:6500},{description:'Mesa principal',quantity:'1',unit_price:'2000',discount:'0',subtotal:2000},{description:'Iluminação',quantity:'1',unit_price:'1500',discount:'0',subtotal:1500}]};
 const detail={proposal,state:kind==='proposal_editor'?'draft':'sent',current_version:1,lead_id:id,recipient:kind==='proposal_client'?id:null,tenant:kind!=='proposal_client',versions:kind==='proposal_editor'?[]:[{version:1,total:13500,sent_at:'2026-10-08T12:00:00Z'}]};
 const rows=empty?[]:[{id,title:proposal.title,total:13500,current_version:1,proposal_state:'sent',client_name:client.full_name,company:proposal.company,expires_on:proposal.expires_on}];
 const workspace={user:{id:"20000000-0000-4000-8000-000000000001"},fullName:'Profissional de teste',organization:{id:org,name:proposal.company,status:'active'},supabase:{from(table){const filters=[];const data=()=>table==='provider_profiles'?{id,organization_id:org,company_name:proposal.company}:table==='event_intake_options'?options.filter(row=>filters.every(([k,v])=>row[k]===v)):table==='inventory_items'?[{id,name:'Vasos do acervo',rental_price:40}]:[];const q=new Proxy({},{get:(_,key)=>key==='then'?(resolve=>Promise.resolve({data:data(),error:null}).then(resolve)):(...args)=>{if(key==='eq')filters.push(args);return q;}});return q;}}};
 const profile={full_name:client.full_name,city:'Assis',state:'SP',budget:18000,event_date:'2030-11-14',event_type:'Casamento',guests:120};
 const metrics={total:leads.length,new:leads.length,active:leads.length,meetings:0,open_proposals:rows.length,negotiating:0,won:0,lost:0,conversion:0,sent:rows.length,accepted:0,rejected:0,won_value:0,average_ticket:0,unread:0,followups:0,by_source:empty?[]:[{label:'Instagram',count:1}],by_stage:empty?[]:[{label:'Novo lead',count:1}]};
 const fixtures={commercialOptions:async()=>({workspace,options,members:[]}),commercialMetrics:async()=>({workspace,metrics}),leadPage:async(search)=>({workspace,rows:leads.filter(lead=>!search.stage||search.stage===lead.stage),total:leads.filter(lead=>!search.stage||search.stage===lead.stage).length}),leadDetail:async()=>({workspace,data:{lead,client,history:[],history_total:0,proposals:rows,requests:[]}}),proposalPage:async()=>({workspace,rows,total:rows.length}),proposalDetail:async()=>({workspace,detail})};
 function load(file){if(cache.has(file))return cache.get(file);const exports={};const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  vm.runInNewContext(code,{exports,Date,URLSearchParams,setTimeout,clearTimeout,require(name){
   if(name==='server-only')return {};
   if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>React.createElement('a',{...props,prefetch:undefined},children)};
   if(name==='next/image')return {__esModule:true,default:props=>{const attributes={...props};delete attributes.priority;return React.createElement('img',attributes);}};
   if(name==='next/navigation')return {usePathname:()=>kind==='proposal_client'?'/cliente/propostas/'+id:'/comercial/'+(kind==='overview'?'':kind),useSearchParams:()=>new URLSearchParams(),useRouter:()=>({push(){},refresh(){},replace(){}}),notFound(){throw new Error('Fixture not found');}};
   if(name==='@/lib/commercial/data')return fixtures;
   if(name==='@/lib/workspace/access')return {requireActiveWorkspace:async()=>workspace};
   if(name==='@/lib/workspace/queries')return {searchRelations:async()=>[],getRecord:async()=>client};
   if(name==='@/lib/category-access')return {readCategoryCapabilities:async()=>({category:"photographer",capabilities:["services","proposals","contracts"],fields:[]}),resolveCategoryCapabilities:async()=>({category:'photographer',capabilities:['services','proposals','contracts','finance','calendar','partnerships'],fields:[]})};if(name==='@/lib/marketplace/data')return {clientIdentity:async()=>({supabase:workspace.supabase,profile}),page:()=>1,text:(search,key)=>search[key]||''};
   if(name.startsWith('@/app/'))return new Proxy({},{get:()=>async()=>({})});
   if(name.endsWith('.module.css')){const prefix=name.includes('commercial.module.css')?'commercial':name.includes('wizard.module.css')?'wizard':'portal';return {__esModule:true,default:new Proxy({},{get:(_,key)=>prefix+'_'+key})};}
   if(name.startsWith('@/'))return load('src/'+name.slice(2)+(name.includes('/components/')?'.tsx':'.ts'));
   if(name.startsWith('./'))return load(posix.join(posix.dirname(file),name)+(file.includes('/components/')?'.tsx':'.ts'));
   return nativeRequire(name);
  }},{filename:file});cache.set(file,exports);return exports;
 }
 const files={overview:'src/app/comercial/page.tsx',leads:'src/app/comercial/leads/page.tsx',pipeline:'src/app/comercial/pipeline/page.tsx',lead:'src/app/comercial/leads/[id]/page.tsx',lead_new:'src/app/comercial/leads/novo/page.tsx',proposal_editor:'src/app/comercial/propostas/[id]/page.tsx',proposal_tenant:'src/app/comercial/propostas/[id]/page.tsx',proposal_client:'src/app/cliente/propostas/[id]/page.tsx',request:'src/app/cliente/profissionais/[id]/solicitar-orcamento/page.tsx'};
 let element=await load(files[kind]).default({params:Promise.resolve({id}),searchParams:Promise.resolve({})});
 if(kind==='proposal_client'||kind==='request'){const {PortalShell}=load('src/components/marketplace/portal-shell.tsx');element=React.createElement(PortalShell,{name:client.full_name,city:profile.city,state:profile.state},element);}
 return renderToStaticMarkup(element);
}
