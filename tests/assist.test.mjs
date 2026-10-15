import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fixture,a,b,ua,ub,customer } from './macrophase-fixture.mjs';
let db,rpc,as,event,client;
before(async()=>{({db,rpc,as,event,client}=await fixture());});after(()=>db?.close());
test('Assist resolves current account and organization without caller identity',async()=>{
 assert.equal((await as(ua,()=>rpc('decpro_assist_identity'))).organization_id,a);
 assert.equal((await as(ub,()=>rpc('decpro_assist_identity'))).organization_id,b);
 assert.equal((await as(customer,()=>rpc('decpro_assist_identity'))).account_type,'client');
});
test('every event Assist tool refuses foreign organization and unlinked client',async()=>{
 for(const name of ['get_event_summary','get_pending_tasks','get_guest_summary','get_operation_summary'])await as(ub,()=>assert.rejects(rpc('decpro_assist_'+name,[event]),/access denied/));
 await as(customer,()=>assert.rejects(rpc('decpro_assist_get_operation_summary',[event]),/scope denied/));
});
test('client Assist uses real budget and guest aggregates without personal records',async()=>{
 await db.query('insert into event_guests(organization_id,event_id,full_name,email,rsvp,companions) values($1,$2,$3,$4,$5,$6)',[a,event,'Private guest','private@example.test','confirmed',2]);
 const result=await as(customer,()=>rpc('decpro_assist_get_guest_summary',[event]));assert.equal(result.data.confirmed,1);assert.equal(result.data.companions,2);assert.ok(!JSON.stringify(result).includes('Private guest'));assert.ok(!JSON.stringify(result).includes('private@example'));
 assert.equal((await as(customer,()=>rpc('decpro_assist_get_budget_summary'))).data.budget,10000);
});
test('clients cannot access inventory or commercial tools, and calls cannot choose SQL',async()=>{
 for(const name of ['get_inventory_conflicts','get_pending_followups'])await as(customer,()=>assert.rejects(rpc('decpro_assist_'+name),/scope denied/));
 await as(ua,()=>assert.rejects(rpc('decpro_assist_context',['execute_sql']),/permission denied/));
});
test('pending tasks are scoped, bounded and omit notes, CPF and private contacts',async()=>{
 const baseline=(await as(customer,()=>rpc('decpro_assist_get_pending_tasks',[event]))).data.total;
 for(let i=0;i<14;i++)await db.query('insert into event_tasks(organization_id,event_id,description,visibility,notes) values($1,$2,$3,$4,$5)',[a,event,'Task '+i,'client','Secret private notes']);
 const result=await as(customer,()=>rpc('decpro_assist_get_pending_tasks',[event]));assert.equal(result.data.rows.length,12);assert.equal(result.data.total,baseline+14);assert.ok(!JSON.stringify(result).includes('Secret private'));
});
test('Assist quota rejects seventh turn and shares organization counters',async()=>{
 for(let i=0;i<6;i++)assert.equal(await as(ua,()=>rpc('decpro_take_assist_turn')),true);assert.equal(await as(ua,()=>rpc('decpro_take_assist_turn')),false);
 assert.equal((await db.query("select attempts from decpro_private.assist_usage where scope='organization' and subject_id=$1",[a])).rows[0].attempts,6);
 await db.exec("update decpro_private.assist_usage set window_started_at=now()-interval '11 minutes'");assert.equal(await as(ua,()=>rpc('decpro_take_assist_turn')),true);
 await db.exec("update decpro_private.assist_usage set attempts=40 where scope='user'");assert.equal(await as(ua,()=>rpc('decpro_take_assist_turn')),false);
});
test('Assist anonymous and service callers cannot invoke tools or read quota data',async()=>{
 for(const role of ['anon','service_role']){await db.exec('set role '+role);try{await assert.rejects(rpc('decpro_assist_get_budget_summary'),/permission denied/);await assert.rejects(db.query('select * from decpro_private.assist_usage'),/permission denied/);}finally{await db.exec('reset role');}}
});
test('unlinking a client immediately revokes Assist event context',async()=>{
 await db.query('update clients set linked_user_id=null where id=$1',[client]);await as(customer,()=>assert.rejects(rpc('decpro_assist_get_guest_summary',[event]),/access denied/));await db.query('update clients set linked_user_id=$1 where id=$2',[customer,client]);
});
