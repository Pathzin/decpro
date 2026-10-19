import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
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
test('each contractual field is individually frozen after send, signature and review',async t=>{
 const {id,doc}=await acceptedContract();
 assert.equal(doc.snapshot.deposit_amount,200);assert.equal(doc.snapshot.payment_model,'deposit_balance');assert.equal(doc.snapshot.installments.length,2);
 assert.equal(doc.snapshot.installments.reduce((n,i)=>n+i.amount,0),2000);
 const computed=(await db.query("select encode(sha256(convert_to(document_snapshot::text,'UTF8')),'hex') hash from client_contracts where id=$1",[id])).rows[0].hash;
 assert.equal(computed,doc.hash);
 await as(ua,()=>rpc('decpro_contract_signature_action',[id,'send',doc.hash,true]));
 for(const state of ['awaiting_signature','signed','reviewed']){
  if(state==='signed')await as(customer,()=>rpc('decpro_contract_signature_action',[id,'sign',doc.hash,true]));
  if(state==='reviewed')await as(ua,()=>rpc('decpro_contract_signature_action',[id,'review',doc.hash,true]));
  for(const [column,value] of Object.entries(changes))await t.test(`${state}: ${column}`,async()=>{
   // Owner SQL intentionally exercises triggers even beyond browser ACLs/RLS.
   await assert.rejects(db.query(`update client_contracts set ${column}=${value} where id=$1`,[id]),/immutable|identity|recipient|snapshot|access denied|mismatch/i);
  });
  await assert.rejects(db.query("update client_contracts set signature_state='legacy' where id=$1",[id]),/Invalid signature transition|Use signature actions/);
  const installment=doc.snapshot.installments[0].id;
  for(const update of ["amount=amount+1","due_date=due_date+1","description='Changed installment'","sequence=99"])await t.test(`${state}: installment ${update}`,()=>assert.rejects(db.query(`update contract_installments set ${update} where id=$1`,[installment]),/immutable/));
  await assert.rejects(db.query('delete from contract_installments where id=$1',[installment]),/immutable/);
  await as(ua,()=>assert.rejects(rpc('decpro_change_contract_due',[id,installment,'2035-10-31',null,'Changed deadline']),/immutable/));
  assert.deepEqual((await as(customer,()=>rpc('decpro_contract_document',[id]))).snapshot,doc.snapshot);
 }
});
test('only a manager can change a draft plan and every such change recomputes the server snapshot/hash',async()=>{
 const {id,doc}=await acceptedContract();const installment=doc.snapshot.installments[0].id;
 await as(customer,()=>assert.rejects(rpc('decpro_change_contract_due',[id,installment,'2030-01-01',null,'Draft change']),/manager/));
 await as(ua,()=>rpc('decpro_change_contract_due',[id,installment,'2030-01-01',null,'Draft change']));
 const next=await as(ua,()=>rpc('decpro_contract_document',[id]));assert.notEqual(next.hash,doc.hash);assert.equal(next.snapshot.installments.find(i=>i.id===installment).due_date,'2030-01-01');
 await as(ua,()=>assert.rejects(rpc('decpro_contract_signature_action',[id,'send',doc.hash,true]),/Current document/));
 await as(ua,()=>rpc('decpro_contract_signature_action',[id,'send',next.hash,true]));
});
test('signature hash A never signs document B; evidence and review audit retain canonical actor/hash',async()=>{
 const first=await acceptedContract(),second=await acceptedContract();assert.notEqual(first.doc.hash,second.doc.hash);
 await as(ua,()=>rpc('decpro_contract_signature_action',[first.id,'send',first.doc.hash,true]));
 await as(ua,()=>rpc('decpro_contract_signature_action',[second.id,'send',second.doc.hash,true]));
 await as(customer,()=>assert.rejects(rpc('decpro_contract_signature_action',[second.id,'sign',first.doc.hash,true]),/Current document/));
 await as(customer,()=>rpc('decpro_contract_signature_action',[first.id,'sign',first.doc.hash,true]));
 const evidence=(await db.query('select * from contract_signatures where contract_id=$1',[first.id])).rows[0];
 assert.equal(evidence.signer_user_id,customer);assert.equal(evidence.signer_name,null);assert.equal(evidence.consent,true);assert.equal(evidence.document_hash,first.doc.hash);
 await assert.rejects(db.query("update contract_signatures set document_hash=repeat('b',64) where contract_id=$1",[first.id]),/immutable/);
 assert.equal((await db.query('select count(*)::int n from contract_payments where contract_id=$1',[first.id])).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from transactions where source_contract_id=$1',[first.id])).rows[0].n,0);
 await as(ua,()=>rpc('decpro_contract_signature_action',[first.id,'review',first.doc.hash,true]));
 const count=(await db.query('select count(*)::int n from transactions where source_contract_id=$1',[first.id])).rows[0].n;assert.ok(count>0);
 await as(ua,()=>rpc('decpro_contract_signature_action',[first.id,'review',first.doc.hash,true]));
 assert.equal((await db.query('select count(*)::int n from transactions where source_contract_id=$1',[first.id])).rows[0].n,count);
 assert.equal((await db.query("select count(*)::int n from transactions where source_contract_id=$1 and (status='pago' or source_payment_id is not null)",[first.id])).rows[0].n,0);
 const audit=(await db.query("select actor_id,details from contract_history where contract_id=$1 and action='signature_review'",[first.id])).rows;
 assert.equal(audit.length,1);assert.equal(audit[0].actor_id,ua);assert.equal(audit[0].details.reviewer,ua);assert.equal(audit[0].details.hash,first.doc.hash);assert.ok(audit[0].details.timestamp);
});
test('physical signature requires an actual signer name and date; it never impersonates a DecPro customer or self-notifies',async()=>{
 const {id,doc}=await acceptedContract();
 for(const name of [null,'','A','123','A'.repeat(151)])await as(ua,()=>assert.rejects(rpc('decpro_contract_signature_action',[id,'physical',doc.hash,true,'2026-01-01',name]),/signer name/));
 await as(ua,()=>assert.rejects(rpc('decpro_contract_signature_action',[id,'physical',doc.hash,true,null,'Ana Silva']),/date/));
 await as(customer,()=>assert.rejects(rpc('decpro_contract_signature_action',[id,'physical',doc.hash,true,'2026-01-01','Ana Silva']),/manager/));
 await as(ua,()=>rpc('decpro_contract_signature_action',[id,'physical',doc.hash,true,'2026-01-01','Ana Silva']));
 await as(ua,()=>rpc('decpro_contract_signature_action',[id,'physical',doc.hash,true,'2026-01-01','Ana Silva']));
 const s=(await db.query('select * from contract_signatures where contract_id=$1',[id])).rows;assert.equal(s.length,1);assert.equal(s[0].signer_name,'Ana Silva');assert.equal(s[0].signer_user_id,null);assert.equal(s[0].recorded_by,ua);assert.equal(s[0].method,'physical');assert.equal(s[0].document_hash,doc.hash);
 const notices=(await db.query("select title,recipient_user_id from planning_reminders where source_kind='contract_signature' and source_record_id=$1",[id])).rows;
 assert.deepEqual(notices,[{title:'Assinatura física registrada',recipient_user_id:customer}]);
 const audit=(await db.query("select details from contract_history where contract_id=$1 and action='signature_physical'",[id])).rows[0].details;
 assert.equal(audit.method,'physical');assert.equal(audit.signer_name,'Ana Silva');assert.equal(audit.recorded_by,ua);assert.equal(audit.signed_date,'2026-01-01');assert.equal(audit.hash,doc.hash);
});
test('signature screen and PDF use only the frozen DTO after names, event and category config change',async()=>{
 const {id,doc}=await acceptedContract();await as(ua,()=>rpc('decpro_contract_signature_action',[id,'send',doc.hash,true]));
 await db.query("update provider_profiles set professional_name='New name' where id=$1",[provider]);
 await db.query("update clients set full_name='Changed client' where id=$1",[client]);
 await db.query("update events set name='Changed event' where id=$1",[event]);
 const original=(await db.query("select fields from provider_category_capabilities where category_id='photographer'")).rows[0].fields;
 await db.query("update provider_category_capabilities set fields='[{\"key\":\"detail_1\",\"label\":\"Changed semantics\",\"type\":\"text\"}]' where category_id='photographer'");
 const after=await as(customer,()=>rpc('decpro_contract_document',[id]));assert.deepEqual(after.snapshot,doc.snapshot);assert.equal(after.hash,doc.hash);
 await db.query("update provider_category_capabilities set fields=$1 where category_id='photographer'",[original]);
 for(const path of ['src/components/contracts/signature-panel.tsx','src/app/contratos/[id]/imprimir/route.ts']){
  const source=readFileSync(path,'utf8');assert.match(source,/decpro_contract_document/);assert.match(source,/doc\.snapshot/);assert.doesNotMatch(source,/\.from\(["'](?:provider_profiles|clients|events|contract_installments)/);
 }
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
