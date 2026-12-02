import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {fixture,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as,event,code,ana,joao;
async function anon(fn){await db.exec('set role anon');try{return await fn();}finally{await db.exec('reset role');}}
const slug='festa-da-julia';
const lookup=(name,digits)=>anon(()=>rpc('decpro_public_share_lookup',[code,name,digits]));
before(async()=>{({db,rpc,as,event}=await fixture());
 await as(customer,()=>rpc('decpro_save_event_site',[event,{slug,title:'Festa da Júlia',privacy:'private',sections:['rsvp','gifts']}]));
 await as(customer,()=>rpc('decpro_publish_event_site',[event,'published']));
 code=(await db.query('select share_code from event_sites where event_id=$1',[event])).rows[0].share_code;
 ana=await as(customer,()=>rpc('decpro_save_event_guest',[event,{full_name:'Ana Maria Souza',phone:'(14) 99876-1234',companions:1}]));
 joao=await as(customer,()=>rpc('decpro_save_event_guest',[event,{full_name:'João Pereira',companions:0}]));
});after(()=>db?.close());
test('every published invitation page gets an unguessable share code and a public summary without the guest list',async()=>{
 assert.match(code,/^[0-9a-f]{12}$/);
 const info=await anon(()=>rpc('decpro_public_share_event',[code]));assert.equal(info.slug,slug);assert.equal(info.title,'Festa da Júlia');
 assert.ok(!JSON.stringify(info).includes('Ana'));
 assert.equal(await anon(()=>rpc('decpro_public_share_event',['000000000000'])),null);
});
test('name plus the last 4 phone digits opens that guest invitation; any mismatch answers the same not found',async()=>{
 for(const [name,digits] of [['Ana Souza','0000'],['Ana','1234'],['Maria Souza Lima','1234'],['João Pereira','1234'],['Ana Souza','12a4']])assert.equal((await lookup(name,digits)).status,'not_found',name+digits);
 const hit=await lookup('ana souza','1234');assert.equal(hit.status,'found');assert.equal(hit.slug,slug);assert.match(hit.token,/^[0-9a-f]{64}$/);
 const dto=await anon(()=>rpc('decpro_guest_invitation_dto',[slug,hit.token]));assert.equal(dto.name,'Ana Maria Souza');assert.equal(dto.max_companions,1);
 assert.equal((await db.query('select invitation_source from event_guests where id=$1',[ana])).rows[0].invitation_source,'party_link');
 assert.equal((await anon(()=>rpc('decpro_public_rsvp',[slug,hit.token,'confirmed',1,null]))).ok,true);
});
test('five wrong digits lock that name for an hour on this link',async()=>{
 for(let n=0;n<5;n++)assert.equal((await lookup('Ana Souza','9999')).status,'not_found');
 assert.equal((await lookup('Ana Souza','1234')).status,'locked');
 await db.query('update decpro_private.share_lookup_failures set window_started_at=now()-interval \'2 hours\'');
 assert.equal((await lookup('Ana Souza','1234')).status,'found');
});
test('guests without a phone or outside the list ask to join; the host approves (merging into the same name) or refuses',async()=>{
 assert.equal((await lookup('João Pereira','0000')).status,'not_found');
 assert.equal((await anon(()=>rpc('decpro_public_share_join',[code,'João Pereira','14 91234-5678',2,'confirmed']))).ok,true);
 assert.equal((await anon(()=>rpc('decpro_public_share_join',[code,'Carla','',0,'confirmed']))).reason,'invalid','first and last name required');
 assert.equal((await anon(()=>rpc('decpro_public_share_join',[code,'Carla Dias','',0,'confirmed']))).ok,true);
 const pending=(await db.query('select id,full_name from event_guests where event_id=$1 and join_request order by full_name',[event])).rows;assert.deepEqual(pending.map(r=>r.full_name),['Carla Dias','João Pereira']);
 assert.equal((await lookup('Carla Dias','0000')).status,'not_found','pending requests never open invitations');
 await as(ub,()=>assert.rejects(rpc('decpro_guest_join_decision',[pending[0].id,true]),/Guest manager required/));
 await as(customer,()=>rpc('decpro_guest_join_decision',[pending[1].id,true]));
 const merged=(await db.query('select rsvp,companions,phone,join_request from event_guests where id=$1',[joao])).rows[0];
 assert.deepEqual({...merged},{rsvp:'confirmed',companions:2,phone:'14 91234-5678',join_request:false});
 assert.equal((await db.query('select count(*)::int n from event_guests where id=$1',[pending[1].id])).rows[0].n,0);
 assert.equal((await lookup('João Pereira','5678')).status,'found','the merged phone now opens the invitation');
 await as(customer,()=>rpc('decpro_guest_join_decision',[pending[0].id,false]));
 assert.equal((await db.query('select count(*)::int n from event_guests where id=$1',[pending[0].id])).rows[0].n,0);
});
test('closed pages accept nothing and individual links record their origin',async()=>{
 await as(customer,()=>rpc('decpro_publish_event_site',[event,'unpublished']));
 assert.equal((await lookup('Ana Souza','1234')).status,'closed');
 assert.equal((await anon(()=>rpc('decpro_public_share_join',[code,'Lia Melo','',0,'confirmed']))).reason,'closed');
 await as(customer,()=>rpc('decpro_publish_event_site',[event,'published']));
 await as(customer,()=>rpc('decpro_create_guest_invitation',[ana,1,true,false]));
 assert.equal((await db.query('select invitation_source from event_guests where id=$1',[ana])).rows[0].invitation_source,'individual');
});
test('public functions that record rate-limit attempts are not read-only (PostgREST runs STABLE ones read-only)',async()=>{
 const {rows}=await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.provolatile in ('s','i') and p.prosrc like '%decpro_public_attempt(%' and p.proname<>'decpro_public_attempt'");
 assert.deepEqual(rows.map(r=>r.proname),[]);
});
test('the guest leaves an optional message for the host and sees it again on the invitation',async()=>{
 const hit=await lookup('Ana Souza','1234');assert.equal(hit.status,'found');
 assert.equal((await anon(()=>rpc('decpro_public_rsvp_message',[slug,hit.token,'Não vou conseguir ir, estarei viajando.']))).ok,true);
 assert.equal((await anon(()=>rpc('decpro_guest_invitation_dto',[slug,hit.token]))).message,'Não vou conseguir ir, estarei viajando.');
 assert.equal((await db.query('select guest_message from event_guests where id=$1',[ana])).rows[0].guest_message,'Não vou conseguir ir, estarei viajando.');
 assert.equal((await anon(()=>rpc('decpro_public_rsvp_message',[slug,hit.token,'x'.repeat(501)]))).ok,false);
 assert.equal((await anon(()=>rpc('decpro_public_rsvp_message',[slug,'0'.repeat(64),'oi']))).ok,false);
 assert.equal((await anon(()=>rpc('decpro_public_rsvp_message',[slug,hit.token,'   ']))).ok,true);
 assert.equal((await db.query('select guest_message from event_guests where id=$1',[ana])).rows[0].guest_message,null);
});
