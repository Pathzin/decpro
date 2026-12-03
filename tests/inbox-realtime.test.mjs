import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { categoryLoader } from '../scripts/category-preview.mjs';
import { fixture, a, b, ua, ub, customer } from './macrophase-fixture.mjs';

const { inboxChanges } = categoryLoader()('src/lib/message-events.ts');
const other = '20000000-0000-4000-8000-000000000003';
let db, rpc, as, conversation;
before(async () => {
  ({ db, rpc, as } = await fixture());
  await db.query("insert into auth.users(id,email) values($1,'other-company@example.test')", [other]);
  await db.query('insert into organization_members(organization_id,user_id) values($1,$2)', [b, other]);
  const provider = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'decorator','Team A','Team A','Assis','SP',true) returning id", [a])).rows[0].id;
  conversation = await as(customer, () => rpc('decpro_start_conversation', [provider]));
});
after(() => db?.close());

test('the inbox only subscribes to changes addressed to the viewer', () => {
  for (const change of inboxChanges(ua)) assert.equal(change.filter, `recipient_user_id=eq.${ua}`);
  const source = readFileSync('src/components/marketplace/message-inbox-live.tsx', 'utf8');
  assert.doesNotMatch(source, /table:\s*"(messages|conversations)"/);
});

test('a message notifies the conversation members only, never another company', async () => {
  // Rows a Realtime subscriber with filter recipient_user_id=eq.<user> would receive.
  const delivered = async user => (await db.query("select id from planning_reminders where source_kind='message' and source_record_id=$1 and recipient_user_id=$2", [conversation, user])).rows.length;
  await as(customer, () => rpc('decpro_send_message', [conversation, 'Para a empresa A']));
  assert.equal(await delivered(ua), 1);
  assert.equal(await delivered(other), 0);
  assert.equal(await delivered(customer), 0);
  await as(ua, () => rpc('decpro_send_message', [conversation, 'Para a cliente']));
  assert.equal(await delivered(customer), 1);
  assert.equal(await delivered(other), 0);
  assert.equal(await delivered(ub), 0);
});
