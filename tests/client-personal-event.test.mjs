import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {fixture,ua,customer} from './macrophase-fixture.mjs';import {readFileSync} from 'node:fs';
let db,rpc,as,event;
async function anon(fn){await db.exec('set role anon');try{return await fn();}finally{await db.exec('reset role');}}
before(async()=>{({db,rpc,as}=await fixture());});after(()=>db?.close());
test('budget is optional for clients',async()=>{await db.query('update client_profiles set budget=null where user_id=$1',[customer]);assert.equal((await db.query('select budget from client_profiles where user_id=$1',[customer])).rows[0].budget,null);});
test('a client creates a personal event and manages its site, guests and gifts alone',async()=>{
 assert.equal(await as(customer,()=>rpc('decpro_client_personal_event')),null);
 event=await as(customer,()=>rpc('decpro_client_save_event',[null,{event_type:'Aniversário',event_date:'2036-03-10',guests:'60'}]));
 assert.ok(event);assert.equal(await as(customer,()=>rpc('decpro_client_personal_event')),event);
 const row=(await db.query('select organization_id,name,venue,guest_count,expected_budget from events where id=$1',[event])).rows[0];
 assert.equal(row.organization_id,'ffffffff-ffff-4fff-8fff-0000000e7e17');assert.equal(row.venue,'A definir');assert.equal(row.guest_count,60);assert.equal(row.expected_budget,null);
 assert.equal(await as(customer,()=>rpc('decpro_planning_event_access',[event,true])),true);
 const guest=await as(customer,()=>rpc('decpro_save_event_guest',[event,{full_name:'Convidada',companions:0}]));assert.ok(guest);
 await as(customer,()=>rpc('decpro_save_event_site',[event,{slug:'festa-pessoal',title:'Minha festa',privacy:'private',sections:['story','rsvp','gifts']}]));
 const gift=await as(customer,()=>rpc('decpro_save_event_gift',[event,null,{title:'Livro'}]));assert.ok(gift.id);
 assert.equal(await as(customer,()=>rpc('decpro_client_save_event',[event,{event_type:'Aniversário',event_date:'2036-04-01',venue:'Salão Azul'}])),event);
 assert.equal((await db.query('select venue,event_date::text d from events where id=$1',[event])).rows[0].venue,'Salão Azul');
});
test('the client sets place, address and time without resetting budget or guests',async()=>{
 await db.query('update events set expected_budget=5000,guest_count=80 where id=$1',[event]);
 await as(customer,()=>rpc('decpro_client_save_event',[event,{name:'Festa da Júlia',venue:'Chácara Recanto Verde',address:'Estrada Municipal, km 4, CEP 19800-000',event_time:'19:30'}]));
 let row=(await db.query("select name,venue,address,to_char(event_time,'HH24:MI') t,expected_budget::int b,guest_count g from events where id=$1",[event])).rows[0];
 assert.deepEqual(row,{name:'Festa da Júlia',venue:'Chácara Recanto Verde',address:'Estrada Municipal, km 4, CEP 19800-000',t:'19:30',b:5000,g:80});
 const place=await as(customer,()=>rpc('decpro_client_event_place',[event]));assert.equal(place.venue,'Chácara Recanto Verde');assert.equal(place.event_time,'19:30');
 await as(customer,()=>rpc('decpro_client_save_event',[event,{name:'Festa da Júlia',venue:'',address:'',event_time:''}]));
 row=(await db.query('select venue,address,event_time from events where id=$1',[event])).rows[0];assert.deepEqual(row,{venue:'A definir',address:null,event_time:null});
 assert.equal((await as(customer,()=>rpc('decpro_client_event_place',[event]))).venue,null);
 await as(customer,()=>assert.rejects(rpc('decpro_client_save_event',[event,{address:'x'.repeat(301)}]),/Invalid event/));
 assert.equal(await as(ua,()=>rpc('decpro_client_event_place',[event])),null);
});
test('migration 0014 resets personal invitations to the standard page',async()=>{
 await db.query("update event_sites set template='romantic',accent='#aa0000' where event_id=$1",[event]);
 const sql=readFileSync('supabase/migrations/202611300014_romam_family_invite.sql','utf8');await db.exec(sql.slice(sql.indexOf('update public.event_sites s'),sql.indexOf('notify pgrst')));
 const row=(await db.query('select sections,template,accent,title from event_sites where event_id=$1',[event])).rows[0];
 assert.deepEqual(row.sections,['rsvp','countdown','venue','gifts']);assert.equal(row.template,'classic');assert.equal(row.accent,'#536349');assert.equal(row.title,'Minha festa');
});
test('other users cannot see or change a personal event',async()=>{
 assert.equal(await as(ua,()=>rpc('decpro_planning_event_access',[event,true])),false);
 await as(ua,()=>assert.rejects(rpc('decpro_client_save_event',[event,{event_date:'2036-05-01'}]),/Client required|Foreign event/));
 await as(ua,()=>assert.rejects(rpc('decpro_save_event_gift',[event,null,{title:'X'}]),/Site manager required/));
 await anon(()=>assert.rejects(rpc('decpro_client_save_event',[null,{event_date:'2036-05-01'}]),/permission denied/));
});
test('personal events are limited and require a date',async()=>{
 await db.query("update client_profiles set event_date=null where user_id=$1",[customer]);
 await as(customer,()=>assert.rejects(rpc('decpro_client_save_event',[null,{}]),/Event date required/));
 for(let n=0;n<4;n++)await as(customer,()=>rpc('decpro_client_save_event',[null,{event_date:'2036-06-0'+(n+1)}]));
 await as(customer,()=>assert.rejects(rpc('decpro_client_save_event',[null,{event_date:'2036-07-01'}]),/limit/));
});
test('the client plans their own personal event: tasks, day schedule and ready templates',async()=>{
 const mine=await as(customer,()=>rpc('decpro_client_personal_event'));
 const page=await as(customer,()=>rpc('decpro_planning_page',[mine,'checklist',1,'','']));assert.equal(page.event.can_manage,true);
 const task=await as(customer,()=>rpc('decpro_save_planning_task',[mine,{title:'Escolher o bolo',status:'pendente',priority:'normal',visibility:'internal'}]));assert.ok(task);
 await as(customer,()=>rpc('decpro_set_planning_task_status',[task,'concluido']));
 const item=await as(customer,()=>rpc('decpro_save_event_schedule',[mine,{activity:'Recepção',time:'19:00',day_offset:'0',status:'pendente',visibility:'internal'}]));assert.ok(item);
 const templates=await as(customer,()=>rpc('decpro_planning_page',[mine,'templates',1,'','']));
 const starter=templates.rows.find(t=>t.name==='Planejamento essencial — qualquer evento');assert.ok(starter);
 assert.ok(await as(customer,()=>rpc('decpro_apply_planning_template',[mine,starter.id]))>=10);
 assert.equal(await as(ua,()=>rpc('decpro_planning_staff',[mine])),false);
 await as(ua,()=>assert.rejects(rpc('decpro_save_planning_task',[mine,{title:'Intruso'}]),/Planning manager required|denied/));
});
test('provider-led events keep planning management with the organization team',async()=>{
 const {rows:[e]}=await db.query("select id from events where organization_id<>'ffffffff-ffff-4fff-8fff-0000000e7e17' and client_id in(select id from clients where linked_user_id=$1) limit 1",[customer]);
 assert.ok(e,'fixture has a provider-led event for the client');assert.equal(await as(customer,()=>rpc('decpro_planning_staff',[e.id])),false);
});
