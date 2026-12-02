import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {fixture,a,b,ua,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as,provider,peer,conversation,professional;
const uc='20000000-0000-4000-8000-000000000003';
const send=(user,id,text)=>as(user,()=>rpc('decpro_send_message',[id,text]));
const read=(user,id)=>as(user,()=>rpc('decpro_read_messages',[id]));
const state=user=>as(user,()=>rpc('decpro_message_inbox_state'));
const receipt=async id=>(await db.query('select read_at from messages where id=$1',[id])).rows[0].read_at;
const unread=async(user,id)=>(await as(user,()=>rpc('decpro_conversation_list'))).rows.find(r=>r.id===id).unread;
before(async()=>{
 ({db,rpc,as}=await fixture());
 await db.query('update organization_members set organization_id=$1 where user_id=$2',[a,ub]);
 await db.query("insert into auth.users(id,email) values($1,'other-side@example.test')",[uc]);
 await db.query('insert into organization_members(organization_id,user_id) values($1,$2)',[b,uc]);
 provider=(await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Team A','Team A','Assis','SP',true) returning id",[a])).rows[0].id;
 peer=(await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Team B','Team B','Assis','SP',true) returning id",[b])).rows[0].id;
 conversation=await as(customer,()=>rpc('decpro_start_conversation',[provider]));
 professional=await as(ua,()=>rpc('decpro_start_provider_conversation',[provider,peer]));
});
after(()=>db?.close());
test('sender teammates cannot read outgoing messages; list and badge agree',async()=>{
 const id=await send(ua,conversation,'Outgoing');
 assert.equal(await unread(ub,conversation),0);
 assert.equal((await state(ub)).unread,0);
 await read(ub,conversation);assert.equal(await receipt(id),null);
 assert.equal(await unread(customer,conversation),1);
 await read(customer,conversation);assert.ok(await receipt(id));
});
test('chat reads clear only the reader notices, preserving preferences and dismissals',async()=>{
 const id=await send(customer,conversation,'Incoming');
 const notices=(await db.query("select id,recipient_user_id from planning_reminders where identity_key like $1",[`notice:message:${id}:%`])).rows;
 const mine=notices.find(r=>r.recipient_user_id===ua).id;
 const colleague=notices.find(r=>r.recipient_user_id===ub).id;
 await as(ua,()=>rpc('decpro_read_notification',[mine,true]));
 await as(ua,()=>rpc('decpro_save_notification_preferences',[{messages:false}]));
 await read(ua,conversation);assert.ok(await receipt(id));
 const rows=(await db.query('select * from notification_receipts where reminder_id in ($1,$2)',[mine,colleague])).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].user_id,ua);assert.ok(rows[0].dismissed_at);
 assert.equal((await as(ua,()=>rpc('decpro_notification_preferences'))).messages,false);
 await read(ub,conversation);
 assert.ok((await db.query('select read_at from notification_receipts where reminder_id=$1 and user_id=$2',[colleague,ub])).rows[0].read_at);
});
test('reading the notification center does not read the chat',async()=>{
 const id=await send(ua,conversation,'Center only');
 const notice=(await db.query("select id from planning_reminders where recipient_user_id=$1 and identity_key like $2",[customer,`notice:message:${id}:%`])).rows[0].id;
 await as(customer,()=>rpc('decpro_read_notification',[notice]));assert.equal(await receipt(id),null);
 await read(customer,conversation);
});
test('professional receipts use recipient sides even after sender leaves; dual members cannot read',async()=>{
 const id=await send(ub,professional,'Professional outgoing');
 assert.equal(await unread(ua,professional),0);
 await read(ua,professional);assert.equal(await receipt(id),null);
 assert.equal(await unread(uc,professional),1);
 await db.query('insert into organization_members(organization_id,user_id) values($1,$2)',[a,uc]);
 await read(uc,professional);assert.equal(await receipt(id),null);
 assert.equal(await unread(uc,professional),0);
 await db.query('delete from organization_members where organization_id=$1 and user_id=$2',[a,uc]);
 await db.query('delete from organization_members where user_id=$1',[ub]);
 await read(uc,professional);assert.ok(await receipt(id));
 await as(customer,()=>assert.rejects(rpc('decpro_read_messages',[professional]),/access denied/));
});
test('migration preserves history and leaves ambiguous professional senders unclassified',async()=>{
 const legacy=await fixture({through:'202611280001_romam_rebrand.sql'});
 try {
  const providers=(await legacy.db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Old A','Old A','Assis','SP',true),($2,'decorator','Old B','Old B','Assis','SP',true) returning id",[a,b])).rows;
  const direct=(await legacy.db.query('insert into conversations(client_id,provider_id) values($1,$2) returning id',[customer,providers[0].id])).rows[0].id;
  const pair=(await legacy.db.query('insert into conversations(provider_id,peer_provider_id) values($1,$2) returning id',[providers[0].id,providers[1].id])).rows[0].id;
  await legacy.db.query("insert into messages(conversation_id,sender_user_id,content,read_at) values($1,$3,'Old direct',now()),($2,$3,'Old professional',null)",[direct,pair,ua]);
  const {readFileSync}=await import('../scripts/source-files.mjs');
  await legacy.db.exec(readFileSync(new URL('../supabase/migrations/202611280002_romam_message_read_sides.sql',import.meta.url),'utf8'));
  const rows=(await legacy.db.query('select conversation_id,sender_provider_id,read_at,content from messages')).rows;
  assert.equal(rows.find(r=>r.conversation_id===direct).sender_provider_id,providers[0].id);
  assert.ok(rows.find(r=>r.conversation_id===direct).read_at);
  assert.equal(rows.find(r=>r.conversation_id===pair).sender_provider_id,null);
  await legacy.as(ub,()=>legacy.rpc('decpro_read_messages',[pair]));
  assert.equal((await legacy.db.query('select read_at from messages where conversation_id=$1',[pair])).rows[0].read_at,null);
  const privileges=(await legacy.db.query("select has_function_privilege('authenticated','decpro_private.message_recipient(uuid,uuid,uuid)','execute') allowed")).rows[0];
  assert.equal(privileges.allowed,false);
 } finally {await legacy.db.close();}
});
test('professional peer replies are unread only for the opposite side',async()=>{
 const id=await send(uc,professional,'Reply from peer');
 assert.equal(await unread(ua,professional),1);
 assert.equal((await state(ua)).unread,1);
 assert.equal(await unread(uc,professional),0);
 await read(uc,professional);assert.equal(await receipt(id),null);
 await read(ua,professional);assert.ok(await receipt(id));
});
test('repeated reads without pending changes consume no write quota',async()=>{
 const id=await send(ua,conversation,'Read once');
 await read(customer,conversation);
 const before=(await db.query('select attempts from decpro_private.write_attempts where user_id=$1',[customer])).rows[0].attempts;
 const firstRead=await receipt(id);
 const notices=(await db.query('select reminder_id,read_at,dismissed_at from notification_receipts where user_id=$1 order by reminder_id',[customer])).rows;
 await as(customer,async()=>{for(let i=0;i<160;i++)await rpc('decpro_read_messages',[conversation]);});
 assert.equal((await db.query('select attempts from decpro_private.write_attempts where user_id=$1',[customer])).rows[0].attempts,before);
 assert.deepEqual(await receipt(id),firstRead);
 assert.deepEqual((await db.query('select reminder_id,read_at,dismissed_at from notification_receipts where user_id=$1 order by reminder_id',[customer])).rows,notices);
});
test('professional sending requires one provable side and cannot forge the sending side',async()=>{
 await db.query('insert into organization_members(organization_id,user_id) values($1,$2)',[a,uc]);
 try {
  await as(uc,()=>assert.rejects(rpc('decpro_send_message',[professional,'Ambiguous sender']),/ambiguous.*side/i));
  await assert.rejects(db.query('insert into messages(conversation_id,sender_user_id,sender_provider_id,content) values($1,$2,$3,$4)',[professional,uc,peer,'Forged side']),/ambiguous.*side/i);
 }finally{await db.query('delete from organization_members where organization_id=$1 and user_id=$2',[a,uc]);}
 await assert.rejects(db.query('insert into messages(conversation_id,sender_user_id,sender_provider_id,content) values($1,$2,$3,$4)',[professional,customer,peer,'Unprovable side']),/ambiguous.*side/i);
 const row=(await db.query('insert into messages(conversation_id,sender_user_id,sender_provider_id,content) values($1,$2,$3,$4) returning sender_provider_id',[professional,uc,provider,'Ignored forged side'])).rows[0];
 assert.equal(row.sender_provider_id,peer);
});
