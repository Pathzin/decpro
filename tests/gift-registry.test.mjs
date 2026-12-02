import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {fixture,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as,event,site,token,other,gift,single;
async function anon(fn){await db.exec('set role anon');try{return await fn();}finally{await db.exec('reset role');}}
const slug='ana-e-pedro-presentes';
before(async()=>{({db,rpc,as,event}=await fixture());
 site=await as(customer,()=>rpc('decpro_save_event_site',[event,{slug,title:'Ana & Pedro',privacy:'private',sections:['story','rsvp','gifts']}]));
 await as(customer,()=>rpc('decpro_publish_event_site',[event,'published']));
 const g1=await as(customer,()=>rpc('decpro_save_event_guest',[event,{full_name:'Guest One',companions:0}]));
 const g2=await as(customer,()=>rpc('decpro_save_event_guest',[event,{full_name:'Guest Two',companions:0}]));
 token=await as(customer,()=>rpc('decpro_create_guest_invitation',[g1,0,false]));
 other=await as(customer,()=>rpc('decpro_create_guest_invitation',[g2,0,false]));
});after(()=>db?.close());
const reserve=(t,id,on=true)=>anon(()=>rpc('decpro_public_reserve_gift',[slug,t,id,on]));
const items=t=>anon(()=>rpc('decpro_public_gifts',[slug,t]));
test('hosts manage gifts with validated links and foreign users cannot write',async()=>{
 gift=(await as(customer,()=>rpc('decpro_save_event_gift',[event,null,{title:'Jogo de taças',description:'Cristal',store_url:'https://loja.example/tacas',price:'249.90',quantity:'2'}]))).id;
 single=(await as(customer,()=>rpc('decpro_save_event_gift',[event,null,{title:'Cafeteira',quantity:'1'}]))).id;
 for(const store_url of ['javascript:alert(1)','http://insecure.example','https://a b'])await as(customer,()=>assert.rejects(rpc('decpro_save_event_gift',[event,null,{title:'X',store_url}]),/constraint/));
 await as(customer,()=>assert.rejects(rpc('decpro_save_event_gift',[event,null,{title:'X',image_path:'00000000-0000-4000-8000-000000000000/00000000-0000-4000-8000-000000000000/00000000-0000-4000-8000-000000000000.optimized.webp'}]),/Foreign image/));
 await as(ub,()=>assert.rejects(rpc('decpro_save_event_gift',[event,null,{title:'Intruso'}]),/Site manager required/));
 const list=await as(customer,()=>rpc('decpro_event_gifts_manage',[event]));assert.equal(list.length,2);assert.equal(list[0].reserved,0);
});
test('only invited guests reserve; strangers see the list but cannot reserve',async()=>{
 assert.equal(await items(null),null,'private site hides the list without an invitation');
 const view=await items(token);assert.equal(view.invited,true);assert.equal(view.items.length,2);assert.equal(view.items[0].available,2);
 for(const t of [null,'','0'.repeat(64)])assert.equal((await reserve(t,gift)).ok,false);
 await db.query("update event_sites set privacy='public' where id=$1",[site]);
 const open=await items(null);assert.equal(open.invited,false);assert.equal(open.items.length,2);
 assert.equal((await reserve(null,gift)).reason,'invitation');
 await db.query("update event_sites set privacy='private' where id=$1",[site]);
});
test('reservations respect quantity, are idempotent, reversible and anonymous to the host',async()=>{
 for(let n=0;n<2;n++)assert.equal((await reserve(token,single)).ok,true);
 assert.equal((await reserve(other,single)).reason,'unavailable');
 let view=await items(other);const cafe=view.items.find(i=>i.id===single);assert.equal(cafe.available,0);assert.equal(cafe.mine,false);
 assert.equal((await items(token)).items.find(i=>i.id===single).mine,true);
 const host=await as(customer,()=>rpc('decpro_event_gifts_manage',[event]));const row=host.find(i=>i.id===single);assert.equal(row.reserved,1);
 for(const k of ['guest','guest_id','guests','name','full_name','reserved_by'])assert.ok(!(k in row),k);
 await as(customer,()=>assert.rejects(db.query('select * from decpro_private.event_gift_reservations'),/permission denied/));
 await anon(()=>assert.rejects(db.query('select * from decpro_private.event_gift_reservations'),/permission denied/));
 await as(customer,()=>assert.rejects(rpc('decpro_save_event_gift',[event,single,{title:'Cafeteira',quantity:'0'}]),/constraint|Quantity/));
 assert.equal((await reserve(token,single,false)).ok,true);
 view=await items(other);assert.equal(view.items.find(i=>i.id===single).available,1);
 assert.equal((await reserve(other,single)).ok,true);
});
test('hidden section closes the list and deleting a gift removes its reservations',async()=>{
 await as(customer,()=>rpc('decpro_save_event_site',[event,{slug,title:'Ana & Pedro',privacy:'private',sections:['story','rsvp']}]));
 assert.equal(await items(token),null);assert.equal((await reserve(token,gift)).reason,'closed');
 await as(customer,()=>rpc('decpro_save_event_site',[event,{slug,title:'Ana & Pedro',privacy:'private',sections:['story','rsvp','gifts']}]));
 assert.equal(await as(customer,()=>rpc('decpro_delete_event_gift',[event,single])),null);
 assert.equal((await db.query('select count(*)::int n from decpro_private.event_gift_reservations where gift_id=$1',[single])).rows[0].n,0);
 assert.equal((await items(token)).items.length,1);
});
