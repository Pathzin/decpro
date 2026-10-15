import {readFileSync} from './source-files.mjs';
import {createServer} from 'node:http';

import {createHmac} from 'node:crypto';
export const org='10000000-0000-4000-8000-000000000001',staff='20000000-0000-4000-8000-000000000001',customer='30000000-0000-4000-8000-000000000001',eventId='40000000-0000-4000-8000-000000000001',providerId='50000000-0000-4000-8000-000000000001';
export const challengeSecret='isolated-global-audit-secret-not-a-real-secret';
const client={user_id:customer,full_name:'Ana Júlia',phone:'18999999999',city:'Assis',state:'SP',budget:30000,event_date:'2035-11-15',event_type:'Casamento',guests:100};
const event={id:eventId,organization_id:org,client_id:customer,name:'Casamento de Ana e João',principal_name:'Ana e João',event_date:'2035-11-15',event_type:'Casamento',venue:'Jardim das Histórias',status:'planejamento',is_draft:false,cover_path:null,created_at:'2026-10-13T12:00:00Z',updated_at:'2026-10-13T12:00:00Z'};
const trust={rating:4.8,review_count:8,reputation:4.6,verified:true,document_verified:false,distribution:{5:6,4:2},verification_status:'verified',availability:'unknown',completed_events:10,response_sample:0,response_rate:null,response_hours:null};
const providers=Array.from({length:12},(_,i)=>({id:i?`50000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`:providerId,organization_id:i?null:org,professional_name:'Maria D’Ávila',company_name:'Estúdio de Histórias '+(i+1),category_id:'photographer',category_name:'Fotógrafos',city:'Assis',state:'SP',description:'Fotografia e filme para cada detalhe de uma celebração. Experiência e atendimento com cuidado.',starting_price:2500,avatar_path:null,cover_path:null,active:true,public_phone:false,public_whatsapp:false,public_slug:'estudio-'+(i+1),public_discovery:true,schedule_enabled:false,daily_capacity:1,minimum_notice_days:0,off_weekdays:[],trust,date_availability:'unknown'}));
const categories=[['photographer','Fotógrafos','fotografos'],['florist','Flores','floriculturas'],['decorator','Decoradores','decoradoras'],['buffet','Buffets','buffets']].map(([id,name,slug],sort_order)=>({id,name,display_name:name,slug,aliases:[],active:true,featured:true,sort_order,search_terms:[name],icon:'suppliers'}));
const planning={total:8,completed:3,pending:5,overdue:1,skipped:0,progress:38,days_to_event:30,guests:{registered:100,confirmed:80,pending:20,declined:0,maybe:0,companions:0,children:0,seats:100}};
const commercial={total:10,new:2,active:8,meetings:1,open_proposals:2,negotiating:40000,won:2,lost:0,won_value:25000,sent:5,accepted:2,rejected:0,conversion:20,average_ticket:12500,unread:2,followups:1,by_source:[],by_stage:[]};
const admin={companies:2,active:1,pending:1,blocked:0,users:3,clients:1,events:1,awaiting_payment:0,ready:0,paid:1,revenue:99,plans:[],growth:[]};
export function authUser(id){return {id,aud:'authenticated',role:'authenticated',email:id===customer?'ana@example.test':'joao@example.test',user_metadata:{full_name:id===customer?'Ana Júlia':'João-Pedro'},app_metadata:{provider:'email',providers:['email']},created_at:'2026-10-13T12:00:00Z'};}
function token(id){const claims={sub:id,aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600,iat:Math.floor(Date.now()/1000),session_id:staff};return Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.'+Buffer.alloc(32,1).toString('base64url');}
export function fixtureCookies(id,origin){const env=readFileSync('.env.local','utf8'),url=env.match(/^NEXT_PUBLIC_SUPABASE_URL\s*=\s*["']?([^\r\n"']+)/m)?.[1];if(!url)throw Error('Missing public Supabase URL');const cookieName='sb-'+new URL(url).hostname.split('.')[0]+'-auth-token',session={access_token:token(id),refresh_token:'fixture-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user:authUser(id)};
 const payload=Buffer.from(JSON.stringify({userId:id,sessionId:staff,expires:Date.now()+590000})).toString('base64url'),signed=payload+'.'+createHmac('sha256',challengeSecret).update(payload).digest('base64url');return [{name:cookieName,value:'base64-'+Buffer.from(JSON.stringify(session)).toString('base64url'),url:origin},{name:'decpro-admin-challenge',value:signed,url:origin}];}
function rpc(name){
 if(name==='decpro_inventory_categories'||name==='decpro_inventory_reserved')return [];
 if(name==='decpro_has_admin_challenge')return true;
 if(name==='decpro_admin_metrics')return admin;
 if(name==='decpro_client_summary')return {budget:30000,contracted:15000,paid:5000,due:10000,remaining:15000};
 if(name==='decpro_upcoming_client_payments')return [{id:eventId,description:'Fotografia',next_due:'2035-11-10'}];
 if(name==='decpro_planning_dashboard')return {next_event:{...event,summary:planning},upcoming:[],appointments:[],overdue_tasks:1,events_pending:1,followups:{today:1}};
 if(name==='decpro_planning_summary')return planning;
 if(name==='decpro_planning_options')return {members:[],providers:[],groups:[],tables:[],categories:[],contracts:[]};
 if(name==='decpro_commercial_metrics')return commercial;
 if(name==='decpro_receivables_summary')return {receivable:10000,overdue:0,next_due:'2035-11-10',pending_confirmation:0,received_period:5000};
 if(name==='decpro_provider_trust')return trust;
 if(name==='decpro_provider_contact')return {phone:null,whatsapp:null,public_phone:false,public_whatsapp:false};
 if(name==='decpro_provider_presentation')return {team_about:'Equipe de fotografia.',website:null,commercial_email:null,public_address:null};
 if(name==='decpro_provider_schedule_page')return {total:0,rows:[]};
 if(/discover_catalog_preview|discover.*providers|browse_providers/.test(name))return {total:28,date:null,rows:providers.slice(0,name.includes('preview')?2:12)};
 if(name==='decpro_planning_events_page')return {total:1,rows:[{...event,summary:planning}]};
 if(name==='decpro_planning_page')return {event:{...event,can_manage:true,private_allowed:true},total:0,rows:[]};
 if(name==='decpro_event_intake_summary')return {event,client,colors:[],services:[],checklist:[],contracts:[],supplier_requests:[],financial:{revenues:0,expenses:0,received:0,pending:0},budget:{expected:30000,contracted:0,paid:0,remaining:30000},counts:{}};
 if(name==='decpro_conversation_list')return {total:1,rows:[{id:eventId,provider_id:providerId,client_id:customer,company_name:'Estúdio de Histórias',full_name:'Ana Júlia',updated_at:'2026-10-13T12:00:00Z',last_message:'Vamos conversar sobre os detalhes?',unread:1}]};
 if(name==='decpro_messages_page')return {total:0,rows:[]};
 if(name==='decpro_operations_page')return {total:0,rows:[],event,summary:{total:0,reserved:0,picked:0,loaded:0,returned:0,damaged:0,remaining:0},totals:{}};
 return {total:0,rows:[]};
}
export function fixtureResponse(input){
 const url=new URL(input.url),path=url.pathname;let id=staff;try{id=JSON.parse(Buffer.from((input.authorization||'').split('.')[1],'base64url')).sub||staff;}catch{}
 if(path.includes('/auth/v1/'))return authUser(id);
 if(path.includes('/storage/v1/'))return [];
 if(path.includes('/rpc/'))return rpc(path.split('/').at(-1));
 const table=path.split('/').at(-1);let rows=table==='decpro_accounts'?[{account_type:id===customer?'client':'decorator'}]:table==='profiles'?[{id,full_name:authUser(id).user_metadata.full_name}]:table==='organization_members'?[{organization_id:org,user_id:id,role:'owner'}]:table==='organizations'?[{id:org,name:'Ateliê de Histórias',status:'active'}]:table==='platform_admins'?[{user_id:id,is_admin:true}]:table==='client_profiles'?[client]:table==='provider_profiles'?providers:table==='provider_categories'?categories:table==='events'?[event]:table==='clients'?[{id:customer,organization_id:org,full_name:'Ana Júlia',linked_user_id:customer,phone:'18999999999'}]:[];
 const target=url.searchParams.get('id');if(target?.startsWith('eq.'))rows=rows.filter(r=>r.id===target.slice(3));if(table==='provider_profiles'&&url.searchParams.has('organization_id'))rows=rows.filter(r=>r.organization_id===org);
 const offset=Number(url.searchParams.get('offset')||0),limit=Number(url.searchParams.get('limit')||1000);rows=rows.slice(offset,offset+limit);
 return input.accept?.includes('vnd.pgrst.object')?rows[0]||null:rows;
}
export function createPerformanceAPI(delay=120){
 const calls=[];
 const server=createServer(async(req,res)=>{if(req.url!=='/request'){res.statusCode=404;return res.end();}let raw='';for await(const chunk of req)raw+=chunk;const input=JSON.parse(raw),url=new URL(input.url),entry={path:url.pathname,query:url.search,route:input.route,prefetch:input.prefetch,method:input.method,accept:input.accept,start:performance.now()};calls.push(entry);await new Promise(r=>setTimeout(r,delay));const data=fixtureResponse(input);entry.end=performance.now();entry.shape=Array.isArray(data)?"array":typeof data;entry.status=data?.status;res.setHeader('Content-Type','application/json');res.setHeader('Content-Range',`0-${Math.max(0,Array.isArray(data)?data.length-1:0)}/${Array.isArray(data)?data.length:1}`);res.end(JSON.stringify(data));});
 return {server,calls};
}
