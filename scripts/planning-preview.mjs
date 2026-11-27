import {readFileSync,existsSync} from './source-files.mjs';
// Render actual React components with synthetic, read-only fixtures.
// No application credentials, database session or external provider is used.

import {createRequire} from 'node:module';
import {posix} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const native=createRequire(import.meta.url);
export const planningPreviewKinds=['overview','dashboard_client','dashboard_staff','checklist','timeline','day','guests','groups','tables','suppliers','templates','history','client','provider','followups','admin','expanded','comments'];
export async function renderPlanningPreview(kind='checklist',empty=false){
 const id='40000000-0000-4000-8000-000000000001',org='10000000-0000-4000-8000-000000000001',user='20000000-0000-4000-8000-000000000001',cache=new Map();
 const header={id,organization_id:org,name:'Casamento de Ana e Pedro',event_type:'Casamento',event_date:'2035-11-14',venue:'Jardim das Flores',can_manage:!['client','provider'].includes(kind),private_allowed:kind!=='provider'};
 const task={id,event_id:id,title:'Confirmar os últimos detalhes da cerimônia',description:'Confirmar cerimônia',task_detail:'Revisar horários e alinhar a chegada dos profissionais com a equipe.',status:'pendente',due_date:'2035-11-07',due_days_before:7,priority:'alta',visibility:'shared',origin:'template',assigned_user_id:user,provider_id:id,contract_id:null,category_id:'decorator',responsible:'Equipe de planejamento'};
 const summary={total:28,completed:19,pending:9,overdue:2,skipped:3,progress:68,days_to_event:35,guests:header.private_allowed?{registered:120,confirmed:96,pending:18,declined:4,maybe:2,companions:15,children:8,seats:131}:null};
 const templates=[{id,organization_id:null,name:'Casamento — planejamento',kind:'checklist',event_type:'Casamento',active:true,auto_apply:true,items:[{title:'Definir local',days_before:180,visibility:'client'},{title:'Organizar convidados',days_before:90,visibility:'client'}]},{id:id.replace(/1$/,'2'),organization_id:org,name:'Cerimônia e recepção',kind:'schedule',event_type:'Casamento',active:true,auto_apply:false,items:[{title:'Recepção',time:'18:00',day_offset:0,visibility:'client'}]}];
 const options={members:[{id:user,name:'Ana · cliente'},{id:id.replace(/1$/,'3'),name:'Mariana · equipe'}],providers:[{id,name:'Flores e Encantos'}],groups:[{id,name:'Família Silva'}],tables:[{id,name:'Mesa 01',capacity:10},{id:id.replace(/1$/,'2'),name:'Mesa 02',capacity:8}],contracts:[{id,name:"Contrato do evento"}],categories:[{id:'decorator',name:'Decoração'},{id:'photographer',name:'Fotografia'}]};
 const byKind={checklist:[task,{...task,id:id.replace(/1$/,'2'),title:'Organizar a lista final de convidados',status:'concluido'}],tasks:[task],timeline:[task,{...task,id:id.replace(/1$/,'2'),title:'Enviar convites',due_date:'2035-10-14'}],day:[{id,activity:'Chegada da equipe e início da montagem',start_time:'08:00:00',day_offset:0,status:'pendente',responsible:'Equipe',venue:'Jardim',notes:'Entrada de serviço',visibility:'shared',assigned_user_id:user,provider_id:id},{id:id.replace(/1$/,'2'),activity:'Desmontagem',start_time:'01:00:00',day_offset:1,status:'pendente',visibility:'internal'}],guests:[{id,full_name:'Convidado de demonstração',phone:null,email:null,group_id:id,group_name:'Família Silva',table_id:id,table_name:'Mesa 01',rsvp:'confirmed',companions:1,age_group:'adult',dietary:'Sem lactose · observação privada',notes:null}],groups:[{id,name:'Família Silva'}],tables:[{id,name:'Mesa 01',capacity:10,occupied:8},{id:id.replace(/1$/,'2'),name:'Mesa 02',capacity:8,occupied:3}],suppliers:[{id,title:'Decoração',company_name:'Flores e Encantos',source:'commercial',status:'confirmed',contract_id:id},{id:id.replace(/1$/,'2'),title:'Fotografia',company_name:null,source:'checklist',status:'evaluating'}],templates,history:[{id,action:'task_created',system:true,created_at:'2026-10-10T10:00:00Z'},{id:id.replace(/1$/,'2'),action:'guest_table_changed',system:false,created_at:'2026-10-10T11:00:00Z'}]};
 const ruleKeys=['lead_followup','proposal_expiry','accepted_contract_task','contract_checklist','event_30','event_7'];
 const results=name=>name==='planning_templates'?templates:name==='planning_automation_rules'?ruleKeys.map((rule_key,i)=>({id:rule_key,organization_id:null,rule_key,enabled:true,days:[1,1,0,0,30,7][i]})):[];
 const supabase={from(table){const query=new Proxy({},{get(_,key){if(key==='then')return resolve=>resolve({data:results(table),count:results(table).length,error:null});return()=>query;}});return query;},storage:{from(){return {createSignedUrls:async paths=>({data:paths.map(path=>({path,signedUrl:'/fixture-private-image'})),error:null})};}}};
 const rpc=async(_supabase,name,args={})=>{
  if(name==='decpro_planning_page')return {event:header,total:empty?0:(byKind[args.p_kind]||[]).length,rows:empty?[]:byKind[args.p_kind]||[]};
  if(name==='decpro_planning_summary')return summary;
  if(name==='decpro_planning_options')return options;
  if(name==='decpro_planning_task_thread')return {total:1,rows:[{id,author:'Participante do evento',content:'Lista revisada. Confirmamos 180 convidados.',created_at:'2026-10-10T10:00Z'}],attachments:[{id,path:`${org}/${id}/${user}/${id}.optimized.webp`}]};
  if(name==='decpro_commercial_followups')return {total:empty?0:1,rows:empty?[]:[{id,title:'Decoração para casamento',next_contact:'2026-10-10T15:00Z'}],tasks:empty?[]:[{id,lead_id:id,description:'Gerar contrato',due_at:'2026-10-10'}]};
  if(name==='decpro_planning_reminders_page')return {total:empty?0:2,rows:empty?[]:[{id,title:'Seu evento está próximo',due_at:'2026-10-10',event_id:id},{id:id.replace(/1$/,'2'),title:'Tarefa com prazo próximo',due_at:'2026-10-10',event_id:id,task_id:id}]};
  if(name==='decpro_planning_dashboard')return {overdue_tasks:2,events_pending:3,upcoming:[task],next_event:{...header,summary},appointments:[{id,title:'Cerimônia',appointment_date:'2035-11-14',appointment_time:'16:00',event_id:id}],followups:{today:3,overdue:2,upcoming:4}};
  if(name==='decpro_planning_events_page')return {total:1,rows:[{...header,summary}]};
  throw new Error('Unexpected preview RPC '+name);
 };
 const workspace={supabase,user:{id:user,user_metadata:{full_name:'Mariana'}},fullName:'Mariana',organization:{id:org,name:'Ateliê DecPro',status:'active'}};
 function load(file){if(cache.has(file))return cache.get(file);const exports={},code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInNewContext(code,{exports,Date,Intl,URL,URLSearchParams,require:name=>{
  if(name==='server-only')return {};
  if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>React.createElement('a',{...props,prefetch:undefined},children)};
  if(name==='next/navigation')return {usePathname:()=>kind==='admin'?'/daniel/olimbo@@/decpro22/planejamento':kind==='client'?'/cliente/planejamento':'/eventos/'+id+'/planejamento',useSearchParams:()=>new URLSearchParams(),useRouter:()=>({refresh(){}})};
  if(name==='@/lib/category-access')return {resolveCategoryCapabilities:async()=>({category:'ceremonial',capabilities:['services','proposals','contracts','finance','calendar','partnerships','global_planning'],fields:[]})};if(name==='@/lib/marketplace/provider-access')return {providerIdentity:async()=>workspace};
  if(name==='@/lib/category-access')return {resolveCategoryCapabilities:async()=>({category:'ceremonial',capabilities:['services','proposals','contracts','finance','calendar','partnerships','global_planning'],fields:[]})};
   if(name==='@/lib/marketplace/data')return {rpc,text:(s,k)=>s[k]||'',page:s=>Math.max(1,Number(s.page)||1),date:n=>n?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo'}).format(new Date(n.length===10?n+'T12:00:00Z':n)):'—'};
  if(name.startsWith('@/app/'))return new Proxy({},{get:()=>async()=>({})});
  if(name.endsWith('.module.css')){const prefix=name.includes('planning.module')?'planning':name.includes('admin.module')?'admin':'portal';return {__esModule:true,default:new Proxy({},{get:(_,key)=>prefix+'_'+key})};}
  if(name.startsWith('@/')||name.startsWith('./')){const path=name.startsWith('@/')?'src/'+name.slice(2):posix.join(posix.dirname(file),name);return load(existsSync(path+'.tsx')?path+'.tsx':path+'.ts');}
  return native(name);
 }},{filename:file});cache.set(file,exports);return exports;}
 async function settle(element){if(!React.isValidElement(element))return element;if(typeof element.type==='function'&&element.type.constructor.name==='AsyncFunction')return settle(await element.type(element.props));if(element.props.children!==undefined)return React.cloneElement(element,{},...(await Promise.all(React.Children.toArray(element.props.children).map(settle))));return element;}
 const {Planner}=load('src/components/planning/planner.tsx'),panels=load('src/components/planning/panels.tsx');let element;
 if(kind.startsWith('dashboard_'))element=React.createElement(panels.PlanningDashboardPanel,{supabase,org:kind==='dashboard_staff'?org:undefined,client:kind==='dashboard_client'});
 else if(kind==='followups')element=React.createElement(React.Fragment,null,React.createElement(panels.Followups,{supabase,org,search:{}}),React.createElement(panels.Reminders,{supabase,org}),React.createElement(panels.Rules,{supabase,org}));
 else if(kind==='admin')element=React.createElement(React.Fragment,null,React.createElement(panels.Rules,{supabase,global:true}),React.createElement(panels.TemplateLibrary,{supabase,global:true,search:{}}));
 else element=React.createElement(Planner,{supabase,eventId:id,base:'/eventos/'+id+'/planejamento',search:{tab:['client','provider','expanded','comments'].includes(kind)?'tasks':kind,...kind==='comments'?{task:id}:{}},userId:user,role:kind==='client'?'client':kind==='provider'?'provider':'staff'});
 if(kind==='admin'){const {AdminShell}=load('src/components/admin/admin-shell.tsx');element=React.createElement(AdminShell,{name:'Administrador',metrics:{active:1,companies:1,users:3,ready:0,clients:1,revenue:0,pending:0}},element);}
 else if(kind==='provider'){element=React.createElement(load('src/app/profissional/layout.tsx').default,{},element);}
 else if(kind==='client'||kind==='dashboard_client'){const {PortalShell}=load('src/components/marketplace/portal-shell.tsx');element=React.createElement(PortalShell,{name:'Ana',city:'Assis',state:'SP'},element);}
 else {const {WorkspaceShell}=load('src/components/workspace/shell.tsx');element=React.createElement(WorkspaceShell,{workspace,title:'Planejamento',description:'Seu evento, um passo de cada vez.'},element);}
 return renderToStaticMarkup(await settle(element));
}
