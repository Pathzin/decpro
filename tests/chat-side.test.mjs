import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { categoryLoader } from '../scripts/category-preview.mjs';
import { fixture, a, b, ua, ub, customer } from './macrophase-fixture.mjs';

const { ownMessage, providerSide } = categoryLoader()('src/lib/chat-side.ts');
const uc = '20000000-0000-4000-8000-000000000003';
let db, rpc, as, provider, peer, conversation, professional;
before(async () => {
  ({ db, rpc, as } = await fixture());
  await db.query('update organization_members set organization_id=$1 where user_id=$2', [a, ub]);
  provider = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Team A','Team A','Assis','SP',true) returning id", [a])).rows[0].id;
  conversation = await as(customer, () => rpc('decpro_start_conversation', [provider]));
  await db.query("insert into auth.users(id,email) values($1,'peer@example.test')", [uc]);
  await db.query('insert into organization_members(organization_id,user_id) values($1,$2)', [b, uc]);
  peer = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Team B','Team B','Assis','SP',true) returning id", [b])).rows[0].id;
  professional = await as(ua, () => rpc('decpro_start_provider_conversation', [provider, peer]));
});
// providerSide() over the test database, as the given user.
const supabaseAs = user => ({
  from: () => ({ select: () => ({ eq: (_, id) => ({ single: async () => ({ data: (await db.query('select provider_id,peer_provider_id from conversations where id=$1', [id])).rows[0] }) }) }) }),
  rpc: async (name, args) => ({ data: await as(user, () => rpc(name, [args.p_id])) }),
});
after(() => db?.close());

test('team chat: messages from the company are own for every teammate, never for the client', async () => {
  await as(ua, () => rpc('decpro_send_message', [conversation, 'Da empresa']));
  await as(customer, () => rpc('decpro_send_message', [conversation, 'Da cliente']));
  const rows = (await db.query('select sender_user_id,sender_provider_id,content from messages where conversation_id=$1', [conversation])).rows;
  const company = rows.find(r => r.content === 'Da empresa'), client = rows.find(r => r.content === 'Da cliente');
  assert.equal(company.sender_provider_id, provider);
  // ub did not write it, but speaks for the same company.
  assert.equal(ownMessage(company, ub, provider), true);
  assert.equal(ownMessage(client, ub, provider), false);
  assert.equal(ownMessage(company, ua, provider), true);
  assert.equal(ownMessage(company, customer, null), false);
  assert.equal(ownMessage(client, customer, null), true);
});

test('legacy professional messages without a recorded side fall back to the author', () => {
  const legacy = { sender_user_id: ua, sender_provider_id: null };
  assert.equal(ownMessage(legacy, ua, provider), true);
  assert.equal(ownMessage(legacy, ub, provider), false);
});

test('provider to provider: each teammate speaks for their own company', async () => {
  assert.equal(await providerSide(supabaseAs(ub), conversation), provider);
  assert.equal(await providerSide(supabaseAs(ub), professional), provider);
  assert.equal(await providerSide(supabaseAs(uc), professional), peer);
  await as(ua, () => rpc('decpro_send_message', [professional, 'De A para B']));
  const row = (await db.query('select sender_user_id,sender_provider_id from messages where conversation_id=$1', [professional])).rows[0];
  assert.equal(ownMessage(row, ub, provider), true);
  assert.equal(ownMessage(row, uc, peer), false);
});

test('the chat window decides the side with ownMessage', () => {
  const source = readFileSync('src/components/marketplace/chat-window.tsx', 'utf8');
  assert.match(source, /ownMessage\(m, userId, side\)/);
  assert.doesNotMatch(source, /data-own=\{m\.sender_user_id === userId\}/);
});
