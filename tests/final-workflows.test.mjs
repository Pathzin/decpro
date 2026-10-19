import {signedLifecycle} from "../scripts/test-contract-lifecycle.mjs";
// Real isolated PostgreSQL/RPC integration. Auth claims are fixture identities,
// not Supabase-issued sessions; managed Auth/HTTP/Realtime need staging.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {fixture,a,ua,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as,event,client,provider,quote,contract;
const professional='80000000-0000-4000-8000-000000000001';
before(async()=>{({db,rpc,as,event,client}=await fixture());rpc=signedLifecycle(rpc);await db.query("insert into auth.users(id,email) values($1,'professional@example.test')",[professional]);await db.query("insert into decpro_accounts(user_id,account_type) values($1,'provider')",[professional]);provider=(await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,daily_capacity) values($1,'decorator','Independent','Independent','Assis','SP',true,10) returning id",[professional])).rows[0].id;});after(()=>db?.close());
test('decorator publishes, client accepts, immutable contract and receipt feed Assist totals',async()=>{
 const lead=await as(ua,()=>rpc('decpro_save_lead',[a,{title:'Integration lead',client:{id:client},event_id:event}]));
 quote=await as(ua,()=>rpc('decpro_create_proposal',[a,lead,randomUUID()]));
 await as(ua,async()=>{await rpc('decpro_save_proposal',[a,quote,1,{title:'Integration proposal',expires_on:'2035-12-01',items:[{description:'Service',quantity:1,unit_price:1000}]}]);await rpc('decpro_send_proposal',[a,quote,1]);});
 await as(customer,()=>rpc('decpro_respond_proposal',[quote,1,'accepted']));
 contract=await as(ua,()=>rpc('decpro_create_managed_contract',[a,{title:'Integration contract',deposit_type:'fixed',deposit_value:0,payment_model:'single',final_due_date:'2035-11-01',activate:true},randomUUID(),quote]));
 const payment=await as(customer,()=>rpc('decpro_record_contract_payment',[contract,300,'2026-10-10','pix_external','Fixture',randomUUID()]));
 await as(ua,()=>rpc('decpro_confirm_contract_payment',[payment]));
 const result=await as(customer,()=>rpc('decpro_assist_get_contract_summary',[event]));assert.equal(result.data.contracted,1000);assert.equal(result.data.paid,300);assert.equal(result.data.balance,700);assert.equal(result.data.next_due,'2035-11-01');
 await as(ub,()=>assert.rejects(rpc('decpro_assist_get_contract_summary',[event]),/access denied/));
});
test('independent professional receives only related shared planning context',async()=>{
 await as(ua,()=>db.query("insert into suppliers(organization_id,provider_id,name,category,city,state) values($1,$2,'Independent','Decoration','Assis','SP')",[a,provider]));
 const supplier=(await db.query('select id from suppliers where provider_id=$1',[provider])).rows[0].id;
 await as(ua,()=>db.query("insert into event_suppliers(organization_id,event_id,supplier_id,category,status) values($1,$2,$3,'Decoration','confirmado')",[a,event,supplier]));
 await as(ua,()=>rpc('decpro_save_planning_task',[event,{title:'Professional shared task',provider_id:provider,visibility:'shared'}]));
 const identity=await as(professional,()=>rpc('decpro_assist_identity'));assert.equal(identity.account_type,'provider');assert.equal(identity.organization_id,null);
 const tasks=await as(professional,()=>rpc('decpro_assist_get_pending_tasks',[event]));assert.equal(tasks.data.total,1);assert.equal(tasks.data.rows[0].title,'Professional shared task');
 await as(professional,()=>assert.rejects(rpc('decpro_assist_get_inventory_conflicts'),/scope denied/));await as(professional,()=>assert.rejects(rpc('decpro_assist_get_guest_summary',[event]),/access denied/));
});
test('owner job cursor visits both organizations and completes a resumable cycle',async()=>{
 const first=await rpc('decpro_planning_job_batch',[1]);assert.equal(first.processed,1);assert.ok(first.next_after);
 const second=await rpc('decpro_planning_job_batch',[1]);assert.equal(second.processed,1);assert.notEqual(second.next_after,first.next_after);
 const third=await rpc('decpro_planning_job_batch',[1]);assert.equal(third.processed,0);assert.equal(third.next_after,null);
 const state=(await db.query('select * from decpro_private.planning_job_state')).rows[0];assert.equal(state.cycles,1);assert.ok(state.last_success_at);
});
test('browser/API roles cannot run scheduler or read its cursor; admin health requires challenge',async()=>{
 for(const role of ['anon','authenticated','service_role']){await db.exec('set role '+role);try{await assert.rejects(rpc('decpro_planning_job_batch',[1]),/permission denied/);await assert.rejects(db.query('select * from decpro_private.planning_job_state'),/permission denied/);}finally{await db.exec('reset role');}}
 await as(ua,()=>assert.rejects(rpc('decpro_admin_job_health'),/denied|challenge|verification/i));
});
test('quota helper rejects unknown kinds and cannot be abused directly through REST roles',async()=>{
 assert.equal(await rpc('decpro_public_attempt',['attacker-generated-kind','token']),false);
 assert.equal(await rpc('decpro_public_attempt',['read_site','x'.repeat(211)]),false);
 for(const role of ['anon','authenticated','service_role']){await db.exec('set role '+role);try{await assert.rejects(rpc('decpro_public_attempt',['read_site','fixture']),/permission denied/);}finally{await db.exec('reset role');}}
 await db.exec('set role anon');try{assert.equal(await rpc('decpro_event_site_dto',['missing-fixture-slug']),null);}finally{await db.exec('reset role');}
});
test('Assist discovery reuses ranking without writing marketplace analytics',async()=>{
 const count=()=>db.query('select count(*)::integer as n from marketplace_search_daily');const before=(await count()).rows[0].n;
 const result=await as(customer,()=>rpc('decpro_assist_search_available_providers',[event,'decorator']));assert.ok(Array.isArray(result.data.rows));assert.ok(result.data.rows.length<=3);assert.equal((await count()).rows[0].n,before);
});
