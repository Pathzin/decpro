import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {fixture,a,ua,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as,event,contract;
before(async()=>{({db,rpc,as}=await fixture());
 const provider=(await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Cerimonial','Cerimonial Assis','Assis','SP',true) returning id",[a])).rows[0].id;
 event=await as(customer,()=>rpc('decpro_client_save_event',[null,{event_type:'Casamento',event_date:'2036-05-20',guests:'80'}]));
 await as(customer,()=>rpc('decpro_save_event_guest',[event,{full_name:'Maria Souza',rsvp:'confirmed',companions:1}]));
 await as(customer,()=>rpc('decpro_save_event_site',[event,{slug:'casamento-teste',title:'Nosso casamento',privacy:'private',sections:['story','rsvp','gifts']}]));
 await as(customer,()=>rpc('decpro_save_event_gift',[event,null,{title:'Jogo de taças'}]));
 const conversation=await as(customer,()=>rpc('decpro_start_conversation',[provider]));
 contract=await as(ua,async()=>(await db.query("select decpro_create_contract($1,'Cerimonial completo',5000,'percent',30,'2036-05-01') as id",[conversation])).rows[0].id);
});
after(()=>db?.close());

test('a provider sees nothing of the client event before the contract is confirmed',async()=>{
 assert.equal(await as(ua,()=>rpc('decpro_planning_event_access',[event,false])),false);
 assert.ok(!(await as(ua,()=>rpc('decpro_planning_events_page',[1]))).rows.some(row=>row.id===event));
});
test('after confirmation and sharing the contracted provider organizes guests and reads gifts',async()=>{
 await as(customer,()=>rpc('decpro_accept_contract',[contract]));
 // Confirmed but not shared yet: checklist only.
 assert.equal(await as(ua,()=>rpc('decpro_planning_event_access',[event,false])),true);
 assert.equal(await as(ua,()=>rpc('decpro_planning_event_access',[event,true])),false);
 await as(customer,()=>rpc('decpro_client_share_planning',[contract,true]));
 assert.equal(await as(ua,()=>rpc('decpro_planning_event_access',[event,true])),true);
 const page=await as(ua,()=>rpc('decpro_planning_events_page',[1]));
 const row=page.rows.find(item=>item.id===event);assert.ok(row);assert.equal(row.summary.guests.registered,1);
 assert.ok(await as(ua,()=>rpc('decpro_save_event_guest',[event,{full_name:'João Lima',rsvp:'pending',companions:0}])));
 assert.equal((await as(ua,()=>rpc('decpro_event_gifts_manage',[event]))).length,1);
 await as(ua,()=>assert.rejects(rpc('decpro_save_event_gift',[event,null,{title:'Presente do fornecedor'}]),/Site manager required/));
 // Another company never gets access.
 assert.equal(await as(ub,()=>rpc('decpro_planning_event_access',[event,false])),false);
});
test('the client can stop sharing guests while the checklist stays visible',async()=>{
 await as(customer,()=>rpc('decpro_client_share_planning',[contract,false]));
 assert.equal(await as(ua,()=>rpc('decpro_planning_event_access',[event,true])),false);
 assert.equal(await as(ua,()=>rpc('decpro_planning_event_access',[event,false])),true);
 await as(ua,()=>assert.rejects(rpc('decpro_save_event_guest',[event,{full_name:'Sem acesso',companions:0}]),/Private planning access denied/));
 await as(ua,()=>assert.rejects(rpc('decpro_client_share_planning',[contract,true]),/Client required/));
 await as(customer,()=>rpc('decpro_client_share_planning',[contract,true]));
 assert.equal(await as(ua,()=>rpc('decpro_planning_event_access',[event,true])),true);
});
