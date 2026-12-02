import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {fixture,customer} from './macrophase-fixture.mjs';
let db,rpc,as,event,family,alexandre,marina,luan,outsider,token,soloToken;
async function anon(fn){await db.exec('set role anon');try{return await fn();}finally{await db.exec('reset role');}}
const slug='festa-familia';
before(async()=>{({db,rpc,as,event}=await fixture());
 await as(customer,()=>rpc('decpro_save_event_site',[event,{slug,title:'Festa',privacy:'private',sections:['rsvp']}]));
 await as(customer,()=>rpc('decpro_publish_event_site',[event,'published']));
 family=await as(customer,()=>rpc('decpro_save_event_seating',[event,'group','Família Alexandre']));
 const guest=name=>as(customer,()=>rpc('decpro_save_event_guest',[event,{full_name:name,group_id:family}]));
 alexandre=await guest('Alexandre Lima');marina=await guest('Marina Lima');luan=await guest('Luan Lima');
 outsider=await as(customer,()=>rpc('decpro_save_event_guest',[event,{full_name:'Pedro Souza'}]));
 token=await as(customer,()=>rpc('decpro_create_guest_invitation',[marina,0,false,false]));
 soloToken=await as(customer,()=>rpc('decpro_create_guest_invitation',[outsider,0,false,false]));
});after(()=>db?.close());
test('a family link shows every member of that family, the opener first, and nobody else',async()=>{
 const f=await anon(()=>rpc('decpro_public_family',[slug,token]));
 assert.equal(f.group,'Família Alexandre');
 assert.deepEqual(f.members.map(m=>m.name),['Marina Lima','Alexandre Lima','Luan Lima']);assert.equal(f.members[0].self,true);
 const solo=await anon(()=>rpc('decpro_public_family',[slug,soloToken]));assert.equal(solo.group,null);assert.deepEqual(solo.members.map(m=>m.name),['Pedro Souza']);
 assert.equal(await anon(()=>rpc('decpro_public_family',[slug,'0'.repeat(64)])),null);
});
test('each family member gets an individual answer from one link',async()=>{
 const r=await anon(()=>rpc('decpro_public_rsvp_family',[slug,token,{[alexandre]:'confirmed',[marina]:'confirmed',[luan]:'declined'}]));assert.equal(r.ok,true);
 const rows=Object.fromEntries((await db.query('select id,rsvp,companions from event_guests where event_id=$1',[event])).rows.map(x=>[x.id,x]));
 assert.equal(rows[alexandre].rsvp,'confirmed');assert.equal(rows[marina].rsvp,'confirmed');assert.equal(rows[luan].rsvp,'declined');assert.equal(rows[outsider].rsvp,'pending');
 assert.equal(rows[luan].companions,0);
});
test('a family link cannot answer for people outside the family, and rejects bad answers',async()=>{
 assert.equal((await anon(()=>rpc('decpro_public_rsvp_family',[slug,token,{[outsider]:'confirmed'}]))).ok,false);
 assert.equal((await anon(()=>rpc('decpro_public_rsvp_family',[slug,token,{[luan]:'maybe'}]))).ok,false);
 assert.equal((await anon(()=>rpc('decpro_public_rsvp_family',[slug,token,{}]))).ok,false);
 assert.equal((await anon(()=>rpc('decpro_public_rsvp_family',[slug,soloToken,{[luan]:'confirmed'}]))).ok,false);
 assert.equal((await db.query('select rsvp from event_guests where id=$1',[outsider])).rows[0].rsvp,'pending');
 assert.equal((await db.query('select rsvp from event_guests where id=$1',[luan])).rows[0].rsvp,'declined');
});
test('family functions are volatile because they record rate-limit attempts',async()=>{
 const rows=(await db.query("select proname,provolatile from pg_proc where proname in ('decpro_public_family','decpro_public_rsvp_family')")).rows;
 assert.equal(rows.length,2);for(const r of rows)assert.equal(r.provolatile,'v',r.proname);
});
