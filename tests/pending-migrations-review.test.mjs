import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {fixture,a,b,ua,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as,client,event,provider,peer;
const admin=randomUUID(),outsider=randomUUID();
before(async()=>{
 ({db,rpc,as,client,event}=await fixture());
 provider=(await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'photographer','Fotógrafo Auditoria','Empresa Auditoria','Assis','SP',true,true) returning id",[a])).rows[0].id;
 peer=(await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'florist','Florista Auditoria','Empresa Flores Auditoria','Assis','SP',true,true) returning id",[b])).rows[0].id;
 for(const [id,email] of [[admin,'admin-audit@example.test'],[outsider,'outsider-audit@example.test']])await db.query('insert into auth.users(id,email) values($1,$2)',[id,email]);
 await db.query("insert into decpro_accounts(user_id,account_type) values($1,'provider')",[outsider]);
 await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active) values($1,'photographer','Terceiro Fotógrafo','Terceira Empresa Auditoria','Assis','SP',true)",[outsider]);
 await db.query('insert into platform_admins(user_id,is_admin) values($1,true)',[admin]);
 await db.query('insert into auth.sessions(id,user_id) values($1,$1)',[admin]);
 await db.query('select public.decpro_issue_admin_challenge($1,$1,600)',[admin]);
});
after(()=>db?.close());
async function withAdmin(fn){await db.query("select set_config('request.jwt.claim.session_id',$1,false)",[admin]);try{return await as(admin,fn);}finally{await db.exec("select set_config('request.jwt.claim.session_id','',false)");}}
async function acceptedContract(extra={}){
 const lead=await as(ua,()=>rpc('decpro_save_lead',[a,{title:'Auditoria de contrato',client:{id:client},event_id:event,provider_id:provider}]));
 const quote=await as(ua,()=>rpc('decpro_create_proposal',[a,lead,randomUUID()]));
 await as(ua,()=>rpc('decpro_save_and_send_proposal',[a,quote,1,{title:'Cobertura auditada',terms:'Condições aceitas',description:'Documento original',items:[{description:'Fotografia',quantity:1,unit_price:2000}],service_details:{detail_1:'8'}}]));
 await as(customer,()=>rpc('decpro_respond_proposal',[quote,1,'accepted']));
 const id=await as(ua,()=>rpc('decpro_create_managed_contract',[a,{title:'Contrato',deposit_type:'fixed',deposit_value:200,payment_model:'deposit_balance',final_due_date:'2035-11-01',activate:false,...extra},randomUUID(),quote]));
 return {id,quote,doc:await as(ua,()=>rpc('decpro_contract_document',[id]))};
}
const changes={
 client_id:'null',provider_id:'null',organization_id:`'${b}'::uuid`,event_id:'null',quote_id:'null',quote_version_id:'null',
 total:'total+1',deposit_amount:'deposit_amount+1',final_due_date:"final_due_date+1",contract_date:'contract_date+1',start_date:"date '2035-10-01'",
 terms:"'Changed terms'",title:"'Changed title'",description:"'Changed description'",document_snapshot:"document_snapshot||'{\"changed\":true}'::jsonb",document_hash:"repeat('b',64)",
 deposit_type:"'percent'",deposit_value:'deposit_value+1',accepted_total:'accepted_total+1',payment_model:"'flexible'",due_days_before:'1',service_date:"date '2035-11-15'",
 external_client_id:'null',commercial_lead_id:'null',category_id:"'florist'",source_kind:"'portal'",supplier_id:`'${randomUUID()}'::uuid`,creation_key:`'${randomUUID()}'::uuid`
};
test('accepted-proposal contracts are plain records: no document flow, online signature retired',async()=>{
 const {id,doc}=await acceptedContract();
 assert.equal(doc.state,'legacy');
 const row=(await db.query('select total,terms,signature_state from client_contracts where id=$1',[id])).rows[0];
 assert.equal(Number(row.total),2000);assert.equal(row.terms,'Condições aceitas');assert.equal(row.signature_state,'legacy');
 for(const [who,op] of [[ua,'send'],[customer,'sign'],[ua,'physical'],[ua,'review']])await as(who,()=>assert.rejects(rpc('decpro_contract_signature_action',[id,op,doc.hash,true,'2026-01-01','Ana Silva']),/permission denied/));
 await as(customer,()=>assert.rejects(rpc('decpro_contract_transition',[id,'confirmed']),/manager/));
 await as(ua,()=>rpc('decpro_contract_transition',[id,'confirmed']));
 assert.equal((await db.query('select status from client_contracts where id=$1',[id])).rows[0].status,'confirmed');
 assert.equal((await db.query('select count(*)::int n from contract_signatures where contract_id=$1',[id])).rows[0].n,0);
});
test('contracts left in the retired signature flow become records; reviewed ones stay frozen history',async t=>{
 const pending=await acceptedContract(),reviewed=await acceptedContract();
 // Owner SQL recreates the states that existed before the registry migration.
 await db.query("update client_contracts set signature_state='awaiting_signature' where id=$1",[pending.id]);
 await db.query("update client_contracts set signature_state='reviewed' where id=$1",[reviewed.id]);
 const migration=readFileSync('supabase/migrations/202611280008_romam_contracts_registry.sql','utf8');
 await db.exec(migration.match(/alter table public\.client_contracts disable[\s\S]*?enable trigger signature_contract_guard;/)[0]);
 assert.equal((await db.query('select signature_state from client_contracts where id=$1',[pending.id])).rows[0].signature_state,'legacy');
 assert.equal((await db.query('select signature_state from client_contracts where id=$1',[reviewed.id])).rows[0].signature_state,'reviewed');
 for(const [column,value] of Object.entries(changes))await t.test(`reviewed: ${column}`,async()=>{
  await assert.rejects(db.query(`update client_contracts set ${column}=${value} where id=$1`,[reviewed.id]),/immutable|identity|recipient|snapshot|access denied|mismatch/i);
 });
 const installment=(await db.query('select id from contract_installments where contract_id=$1 limit 1',[reviewed.id])).rows[0].id;
 await assert.rejects(db.query('update contract_installments set amount=amount+1 where id=$1',[installment]),/immutable/);
});
test('the platform no longer renders contract documents or signature screens',()=>{
 for(const path of ['src/components/contracts/signature-panel.tsx','src/app/contratos/[id]/imprimir/route.ts'])assert.equal(existsSync(path),false,path);
 const detail=readFileSync('src/components/contracts/contract-detail.tsx','utf8');assert.doesNotMatch(detail,/Signature|assinatura online|Assinar/);
});
test('finalized service schema retains its meaning; future active categories get only the safe fallback',async()=>{
 const data={request_id:randomUUID(),client:{id:client},event:{name:'Frozen service',event_type:'Casamento',event_date:'2039-11-15'},services:{},palette:[],service_details:{detail_1:'8'}};
 const id=await as(ua,()=>rpc('decpro_save_service_intake',[a,null,data,true]));
 const original=(await db.query('select service_fields from events where id=$1',[id])).rows[0].service_fields;assert.equal(original[0].label,'Duração (horas)');
 await assert.rejects(db.query("update events set service_fields='[]' where id=$1",[id]),/immutable/);
 await db.query("insert into provider_categories(id,name) values('future_safe','Categoria futura')");
 await db.query("update provider_profiles set category_id='future_safe' where id=$1",[provider]);
 const fallback=await as(ua,()=>rpc('decpro_category_context',[a]));assert.deepEqual(fallback.capabilities,['services','proposals','contracts','finance','calendar','partnerships']);assert.equal(fallback.fields[0].label,'Serviço');
 assert.deepEqual((await db.query('select service_fields from events where id=$1',[id])).rows[0].service_fields,original);
 await db.query("update provider_profiles set category_id='photographer' where id=$1",[provider]);
});
test('send rollback is atomic and accepted version plus published field schema stay immutable',async()=>{
 const lead=await as(ua,()=>rpc('decpro_save_lead',[a,{title:'Atomic proposal',client:{id:client},provider_id:provider}]));
 const id=await as(ua,()=>rpc('decpro_create_proposal',[a,lead,randomUUID()]));
 const before=(await db.query('select title,total from quotes where id=$1',[id])).rows[0];
 await as(ua,()=>assert.rejects(rpc('decpro_save_and_send_proposal',[a,id,1,{title:'Attempted change',items:[]}]),/Complete a valid proposal/));
 assert.deepEqual((await db.query('select title,total from quotes where id=$1',[id])).rows[0],before);
 await as(ua,()=>rpc('decpro_save_and_send_proposal',[a,id,1,{title:'Published schema',items:[{description:'Real service',quantity:1,unit_price:100}],service_details:{detail_1:'5'}}]));
 const snap=(await db.query('select snapshot from quote_versions where quote_id=$1',[id])).rows[0].snapshot;
 await as(customer,()=>rpc('decpro_respond_proposal',[id,1,'accepted']));
 await assert.rejects(db.query('update quotes set accepted_version=2 where id=$1',[id]),/immutable|state|transition|version/i);
 await assert.rejects(db.query("update quote_versions set snapshot='{}' where quote_id=$1",[id]),/immutable|Snapshot/);
 const config=(await db.query("select fields from provider_category_capabilities where category_id='photographer'")).rows[0].fields;
 await db.query("update provider_category_capabilities set fields='[]' where category_id='photographer'");
 assert.deepEqual((await db.query('select snapshot from quote_versions where quote_id=$1',[id])).rows[0].snapshot,snap);
 await db.query("update provider_category_capabilities set fields=$1 where category_id='photographer'",[config]);
});
test('official support shares inbox unread, notifications, sound preference and read tracking; uses canonical types with bounded pagination',async()=>{
 const id=await as(customer,()=>rpc('decpro_start_site_support',[randomUUID(),{event_type:'15 anos'}]));
 const intake=(await db.query('select intake from event_site_support where id=$1',[id])).rows[0].intake;
 assert.equal(intake.event_type_id,'Debutante');assert.equal(intake.event_type,'15 anos');
 await as(customer,()=>assert.rejects(rpc('decpro_start_site_support',[randomUUID(),{}]),/event type/));
 await db.query("insert into event_intake_options(kind,id,label,position) values('type','future_event','Evento futuro',99)");
 await as(customer,()=>rpc('decpro_start_site_support',[randomUUID(),{event_type:'future_event'}]));
 const pre=await withAdmin(()=>rpc('decpro_message_inbox_state'));assert.ok(pre.support>=1);assert.ok(pre.unread>=pre.support);
 await withAdmin(()=>rpc('decpro_read_site_support',[id]));
 await withAdmin(()=>rpc('decpro_send_site_support',[id,'Olá, vamos cuidar do seu site',randomUUID()]));
 const unread=await as(customer,()=>rpc('decpro_message_inbox_state'));assert.ok(unread.support>=1);assert.ok(unread.latest.some(n=>n.id));
 await as(customer,()=>rpc('decpro_set_message_sound',[true]));assert.equal((await as(customer,()=>rpc('decpro_message_inbox_state'))).sound,true);
 await as(customer,()=>rpc('decpro_read_site_support',[id]));assert.equal((await as(customer,()=>rpc('decpro_message_inbox_state'))).support,0);
 await as(outsider,async()=>{assert.equal((await db.query('select * from event_site_support')).rows.length,0);assert.equal((await db.query('select * from event_site_support_messages')).rows.length,0);});
 await as(customer,()=>assert.rejects(db.query("insert into event_site_support_messages(thread_id,sender_user_id,body,request_key) values($1,$2,'Bypass',$3)",[id,customer,randomUUID()]),/permission denied/));
 await withAdmin(async()=>{for(let i=0;i<51;i++)await rpc('decpro_send_site_support',[id,'Paginação '+i,randomUUID()]);});
 const page1=await as(customer,()=>rpc('decpro_site_support_page',[id,1])),page2=await as(customer,()=>rpc('decpro_site_support_page',[id,2]));
 assert.equal(page1.messages.length,50);assert.equal(page2.messages.length,3);assert.ok(!page1.messages.some(m=>page2.messages.some(n=>n.id===m.id)));
});
test('professional pair RLS, send/read RPCs and badges authorize both peers and reject client, third provider and base-challenged admin',async()=>{
 const id=await as(ua,()=>rpc('decpro_start_provider_conversation',[provider,peer]));
 assert.equal(await as(ub,()=>rpc('decpro_start_provider_conversation',[peer,provider])),id);
 await as(ua,()=>rpc('decpro_send_message',[id,'Parceria privada']));
 await as(ub,async()=>{assert.equal((await db.query('select id from conversations where id=$1',[id])).rows.length,1);assert.equal((await db.query('select id from messages where conversation_id=$1',[id])).rows.length,1);assert.ok((await rpc('decpro_message_inbox_state')).unread>0);await rpc('decpro_read_messages',[id]);assert.equal((await db.query('select read_at from messages where conversation_id=$1',[id])).rows[0].read_at!==null,true);});
 await as(ub,()=>rpc('decpro_send_message',[id,'Confirmado']));await as(ua,()=>rpc('decpro_read_messages',[id]));
 for(const user of [customer,outsider,admin]){
  const check=()=>as(user,async()=>{
   assert.equal((await db.query('select id from conversations where id=$1',[id])).rows.length,0);assert.equal((await db.query('select id from messages where conversation_id=$1',[id])).rows.length,0);
   await assert.rejects(rpc('decpro_send_message',[id,'Intrusão']),/access denied/);await assert.rejects(rpc('decpro_read_messages',[id]),/access denied/);
  });
  if(user===admin){await db.query("select set_config('request.jwt.claim.session_id',$1,false)",[admin]);}await check();await db.exec("select set_config('request.jwt.claim.session_id','',false)");
 }
 const policies=(await db.query("select pg_get_expr(polqual,polrelid) expr from pg_policy where polrelid in ('public.messages'::regclass,'public.conversations'::regclass)")).rows;
 assert.ok(policies.every(p=>p.expr.includes('decpro_conversation_member')));
});
