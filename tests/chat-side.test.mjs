import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { categoryLoader } from '../scripts/category-preview.mjs';
import { fixture, a, ua, ub, customer } from './macrophase-fixture.mjs';

const { ownMessage } = categoryLoader()('src/lib/chat-side.ts');
let db, rpc, as, provider, conversation;
before(async () => {
  ({ db, rpc, as } = await fixture());
  await db.query('update organization_members set organization_id=$1 where user_id=$2', [a, ub]);
  provider = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Team A','Team A','Assis','SP',true) returning id", [a])).rows[0].id;
  conversation = await as(customer, () => rpc('decpro_start_conversation', [provider]));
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
