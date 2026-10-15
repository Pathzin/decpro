import {readFileSync} from '../scripts/source-files.mjs';
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
const db=new PGlite({extensions:{pg_trgm}});
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002',ua='20000000-0000-4000-8000-000000000001',ub='20000000-0000-4000-8000-000000000002';
before(async()=>{
 // Reuse the established foundation fixture, then run every actual migration.
 const source=readFileSync(new URL('./database.test.mjs',import.meta.url),'utf8');
 const bootstrap=source.match(/await db\.exec\(`([\s\S]*?)`\);/)[1].replace(/\$\{(ua|ub|a|b)\}/g,(_,name)=>({ua,ub,a,b})[name]);
 await db.exec(bootstrap);
 const root=new URL('../supabase/migrations/',import.meta.url);
 for(const name of readdirSync(root).filter(name=>name.endsWith('.sql')).sort()){
  await db.exec(readFileSync(new URL(name,root),'utf8'));
  // Check Part 1 repeatability before later migrations evolve its functions.
  if(name==='202610080002_decpro_event_intake.sql')await db.exec(readFileSync(new URL(name,root),'utf8'));
 }
});
beforeEach(()=>db.exec("update decpro_private.write_attempts set window_started_at=now()-interval '11 minutes'"));
after(async()=>await db.close());
async function asUser(user,callback){await db.exec(`set role authenticated;select set_config('request.jwt.claim.sub','${user}',false);select set_config('request.jwt.claim.session_id','${user}',false)`);try{return await callback();}finally{await db.exec(`reset role;select set_config('request.jwt.claim.sub','',false)`);}}
const input=(changes={})=>({client:{full_name:'Private fixture',phone:'',email:'fixture@example.test',document_number:'529.982.247-25'},event:{name:'Event fixture',event_type:'Casamento',event_date:'2030-11-14',city:'Assis',state:'SP',expected_budget:'60000'},services:{},palette:[],...changes});
async function save(data,finalize=true,id=null,org=a){return (await db.query('select public.decpro_save_event_intake($1,$2,$3,$4) as id',[org,id,JSON.stringify(data),finalize])).rows[0].id;}
let draft,event,externalClient;
test('external client needs no Auth account; CPF is normalized and private to its tenant',async()=>{
 event=await asUser(ua,()=>save(input()));
 const c=(await db.query('select c.* from clients c join events e on e.client_id=c.id where e.id=$1',[event])).rows[0];externalClient=c.id;
 assert.equal(c.linked_user_id,null);assert.equal(c.document_number,'52998224725');assert.equal(c.phone,null);
 assert.equal((await db.query(`select count(*)::int as n from auth.users`)).rows[0].n,2);
 await asUser(ub,async()=>{assert.equal((await db.query('select document_number from clients where id=$1',[c.id])).rows.length,0);});
});
test('empty draft persists and can be resumed without duplicating client or event',async()=>{
 draft=await asUser(ua,()=>save({client:{},event:{},services:{},palette:[]},false));
 const c=(await db.query('select client_id,is_draft,name,event_date from events where id=$1',[draft])).rows[0];assert.equal(c.is_draft,true);assert.equal(c.event_date,null);
 await asUser(ua,()=>save(input(),false,draft));
 assert.equal((await db.query('select client_id from events where id=$1',[draft])).rows[0].client_id,c.client_id);
});
test('finalization is atomic, generates dynamic service checklist and persists the palette',async()=>{
 const newCategory='future_service';await db.query("insert into provider_categories values($1,'Future service')",[newCategory]);
 const id=await asUser(ua,()=>save(input({services:{[newCategory]:{state:'not_needed'}},palette:[{name:'Champagne',hex:'#A88455'}]})));
 const rows=(await db.query('select category_id,service_state,status from event_tasks where event_id=$1',[id])).rows;
 assert.equal(rows.filter(row=>row.category_id!==null).length,(await db.query('select count(*)::int as n from provider_categories')).rows[0].n);
 assert.equal(rows.find(r=>r.category_id===newCategory).status,'concluido');assert.equal(rows.find(r=>r.category_id==='photographer').service_state,'missing');
 assert.equal((await db.query('select count(*)::int as n from event_colors where event_id=$1',[id])).rows[0].n,1);
});
test('invalid final data rolls back all creation; unknown and cross-tenant clients/drafts are denied',async()=>{
 const before=(await db.query('select count(*)::int as n from events')).rows[0].n;
 await asUser(ua,async()=>{await assert.rejects(save(input({event:{name:'Missing date'}})),/required/);});
 assert.equal((await db.query('select count(*)::int as n from events')).rows[0].n,before);
 await asUser(ub,async()=>{await assert.rejects(save(input(),false,draft,b),/Draft access denied/);await assert.rejects(save(input({client:{id:externalClient}}),true,null,b),/Client access denied/);await assert.rejects(save(input(),true,null,a),/Tenant access denied/);});
});
test('external supplier and existing contract reuse supplier, contract, payment and finance tables',async()=>{
 const payload=input({services:{photographer:{state:'defined',name:'Private external supplier',phone:'000',city:'Assis',state_code:'SP',contract:{enabled:true,description:'Existing photography',total:'10000',deposit:'2000',paid:'2500',contract_date:'2030-10-01',payment_date:'2030-10-02',due_date:'2030-11-10'}}}});
 const id=await asUser(ua,()=>save(payload));
 const contract=(await db.query('select * from client_contracts where event_id=$1',[id])).rows[0];assert.equal(contract.client_id,null);assert.equal(contract.provider_id,null);assert.equal(contract.source_kind,'existing');
 const finance=(await db.query('select status,amount from transactions where event_id=$1 order by status',[id])).rows;
 assert.deepEqual(finance,[{status:'pago',amount:'2500.00'},{status:'pendente',amount:'7500.00'}]);
 assert.equal((await db.query('select count(*)::int as n from provider_profiles')).rows[0].n,0);
 await asUser(ua,async()=>{const summary=(await db.query('select decpro_event_intake_summary($1,$2) as result',[a,id])).rows[0].result;assert.equal(Number(summary.remaining),50000);assert.equal(Number(summary.contracts[0].paid),2500);await assert.rejects(db.query("update transactions set amount=1 where source_contract_id=$1",[contract.id]),/Linked finances/);});
 await asUser(ub,async()=>{assert.equal((await db.query('select * from client_contracts where id=$1',[contract.id])).rows.length,0);await assert.rejects(db.query('select decpro_event_intake_summary($1,$2)',[a,id]),/Tenant access denied/);});
});
test('invalid amounts, overspending, NaN and repeated CPF fail closed',async()=>{
 for(const overrides of [{total:'NaN'},{total:'100',paid:'101'},{total:'100',deposit:'101'}])await asUser(ua,async()=>await assert.rejects(save(input({services:{florist:{state:'defined',name:'External',contract:{enabled:true,total:'100',paid:'0',deposit:'0',due_date:'2030-01-01',...overrides}}}})),/Invalid existing/));
 await asUser(ua,async()=>{await assert.rejects(save(input({client:{full_name:'Private',document_number:'11111111111'}})),/Invalid CPF/);await assert.rejects(save(input({event:{name:'Event',event_type:'Other',event_date:'2030-01-01',expected_budget:'NaN'}})),/Invalid event budget/);});
});
test('optional DecPro link confirms exact customer account and preserves all record IDs',async()=>{
 const user='30000000-0000-4000-8000-000000000001';await db.exec(`insert into auth.users(id,email) values('${user}','fixture@example.test');insert into decpro_accounts(user_id,account_type) values('${user}','client');insert into client_profiles(user_id,full_name,phone,city,state,budget) values('${user}','Client account','11999999999','Assis','SP',1000);`);
 await asUser(ua,async()=>{await assert.rejects(db.query('select decpro_link_external_client($1,$2,$3,false)',[a,externalClient,'fixture@example.test']),/Client link denied/);await db.query('select decpro_link_external_client($1,$2,$3,true)',[a,externalClient,'fixture@example.test']);});
 assert.equal((await db.query('select linked_user_id from clients where id=$1',[externalClient])).rows[0].linked_user_id,user);
 assert.equal((await db.query('select client_id from events where id=$1',[event])).rows[0].client_id,externalClient);
 await asUser(ub,async()=>await assert.rejects(db.query('select decpro_link_external_client($1,$2,$3,true)',[a,externalClient,'fixture@example.test']),/Client link denied/));
});
let partner,regional;
test('recommendations rank actual partners first, then local and served regions, using SQL pagination',async()=>{
 const owner=(await db.query(`insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Owner fixture','Owner fixture','Assis','SP',true) returning id`,[a])).rows[0].id;
 const account=ua;
 partner=(await db.query(`insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active) values($1,'photographer','Partner fixture','ZZ Partner','Other city','PR',true) returning id`,[account])).rows[0].id;
 regional=(await db.query(`insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active) values($1,'photographer','Local fixture','AA Local','Assis','SP',true) returning id`,[account])).rows[0].id;
 const serves=(await db.query(`insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active) values($1,'photographer','Region fixture','BB Region','Other city','SP',true) returning id`,[account])).rows[0].id;
 await db.query('insert into provider_service_areas values($1,$2,$3)',[serves,'Assis','SP']);await db.query('insert into provider_partnerships values($1,$2)',[owner,partner]);
 await asUser(ua,async()=>{const result=(await db.query('select decpro_event_recommendations($1,$2,$3,$4,null,1) as result',[a,'photographer','Assis','SP'])).rows[0].result;assert.deepEqual(result.rows.map(p=>p.id),[partner,regional,serves]);assert.equal(result.rows[0].partner,true);assert.ok(!JSON.stringify(result).includes('document_number'));assert.ok(!JSON.stringify(result).includes('availability'));});
});
test('selecting a DecPro provider creates a private event supplier and never edits its profile',async()=>{
 const original=(await db.query('select company_name from provider_profiles where id=$1',[regional])).rows[0].company_name;
 const id=await asUser(ua,()=>save(input({services:{photographer:{state:'defined',provider_id:regional,name:'Private local label'}}})));
 assert.equal((await db.query('select company_name from provider_profiles where id=$1',[regional])).rows[0].company_name,original);
 assert.equal((await db.query('select count(*)::int as n from event_suppliers where event_id=$1',[id])).rows[0].n,1);
 await asUser(ub,async()=>await assert.rejects(db.query('select decpro_event_recommendations($1,$2)',[a,'photographer']),/Tenant access denied/));
});
test('request identity makes network retries idempotent instead of duplicating events or contracts',async()=>{
 const data=input({request_id:'40000000-0000-4000-8000-000000000001'});
 const id=await asUser(ua,()=>save(data));const retry=await asUser(ua,()=>save(data));assert.equal(id,retry);
 const draftData=input({request_id:'40000000-0000-4000-8000-000000000002'});const first=await asUser(ua,()=>save(draftData,false));const again=await asUser(ua,()=>save(draftData,false));assert.equal(first,again);
});

test('calendar excludes drafts with dates and checklist completion updates service state',async()=>{
 await asUser(ua,async()=>{
  const calendar=(await db.query('select decpro_calendar_page($1,$2,$3,1) as result',[a,'2030-11-01','2030-11-30'])).rows[0].result;
  assert.ok(!calendar.rows.some(row=>row.id===draft));
  await db.query("update event_tasks set status='concluido' where event_id=$1 and category_id='photographer'",[event]);
  assert.equal((await db.query("select service_state from event_tasks where event_id=$1 and category_id='photographer'",[event])).rows[0].service_state,'defined');
  await db.query("update event_tasks set status='pendente' where event_id=$1 and category_id='photographer'",[event]);
  assert.equal((await db.query("select service_state from event_tasks where event_id=$1 and category_id='photographer'",[event])).rows[0].service_state,'missing');
 });
});
test('fully paid existing contract needs no future due date and does not create pending balance',async()=>{
 const id=await asUser(ua,()=>save(input({services:{florist:{state:'defined',name:'External paid fixture',contract:{enabled:true,total:'100',paid:'100',deposit:'0'}}}})));
 const rows=(await db.query('select status,amount from transactions where event_id=$1',[id])).rows;
 assert.deepEqual(rows,[{status:'pago',amount:'100.00'}]);
});

test('recommendation pagination bounds each database response instead of returning the full directory',async()=>{
 for(let index=0;index<14;index++)await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active) values($1,'photographer','Pagination fixture',$2,'Assis','SP',true)",[ua,'Pagination fixture '+index]);
 await asUser(ua,async()=>{
  const first=(await db.query("select decpro_event_recommendations($1,'photographer','Assis','SP',null,1) as result",[a])).rows[0].result;
  const second=(await db.query("select decpro_event_recommendations($1,'photographer','Assis','SP',null,2) as result",[a])).rows[0].result;
  assert.equal(first.rows.length,12);assert.ok(second.rows.length>0&&second.rows.length<=12);assert.equal(first.rows[0].id,partner);
  assert.ok(second.rows.every(row=>!first.rows.some(previous=>previous.id===row.id)));
 });
});
