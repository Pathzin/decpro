import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fixture, a, b, ua, ub, customer } from './macrophase-fixture.mjs';

// Couto Cerimonial case: accepted proposal of R$ 23.000 and a portal contract of
// R$ 22.650 with the same provider, without quote_id. Spending must count R$ 22.650 once.
let db, rpc, as, client, provider, quote, contract;
const summary = () => as(customer, () => rpc('decpro_client_summary'));
before(async () => {
  ({ db, rpc, as, client } = await fixture());
  await db.query('update client_profiles set budget=85000 where user_id=$1', [customer]);
  provider = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'ceremonial','Couto','Couto Cerimonial','Assis','SP',true,true) returning id", [a])).rows[0].id;
  const lead = await as(ua, () => rpc('decpro_save_lead', [a, { title: 'Cerimonial', request_id: randomUUID(), client: { id: client }, provider_id: provider }]));
  quote = await as(ua, () => rpc('decpro_create_proposal', [a, lead, randomUUID()]));
  await as(ua, () => rpc('decpro_save_and_send_proposal', [a, quote, 1, { title: 'Couto Cerimonial — Casamento', items: [{ description: 'Cerimonial', quantity: 1, unit_price: 23000 }] }]));
  await as(customer, () => rpc('decpro_respond_proposal', [quote, 1, 'accepted']));
});
after(() => db?.close());

test('an accepted proposal alone is committed', async () => {
  assert.equal((await summary()).contracted, 23000);
});

test('the portal contract for the same provider and event replaces the proposal: R$ 22.650, not R$ 45.650', async () => {
  const conversation = await as(customer, () => rpc('decpro_start_conversation', [provider]));
  contract = await as(ua, () => rpc('decpro_create_contract', [conversation, 'Couto Cerimonial para casamento de Mariana', 22650, 'percent', 30, '2036-04-22']));
  // Proposed: still the proposal's value, once.
  assert.equal((await summary()).contracted, 23000);
  await as(customer, () => rpc('decpro_accept_contract', [contract]));
  const result = await summary();
  assert.equal(result.contracted, 22650);
  assert.equal(result.remaining, 85000 - 22650);
  const page = await as(customer, () => rpc('decpro_client_expenses_page'));
  assert.deepEqual(page.rows.map(r => [r.id, r.total]), [[contract, 22650]]);
  // Nothing was deleted or rewritten: both records keep their values.
  assert.equal((await db.query("select proposal_state from quotes where id=$1", [quote])).rows[0].proposal_state, 'accepted');
  assert.equal(Number((await db.query('select total from client_contracts where id=$1', [contract])).rows[0].total), 22650);
  assert.equal((await db.query('select quote_id from client_contracts where id=$1', [contract])).rows[0].quote_id, null);
});

test('another provider does not absorb the proposal', async () => {
  const other = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'dj','DJ','DJ Outro','Assis','SP',true,true) returning id", [b])).rows[0].id;
  const conversation = await as(customer, () => rpc('decpro_start_conversation', [other]));
  const djContract = await as(ub, () => rpc('decpro_create_contract', [conversation, 'DJ', 5000, 'fixed', 0, '2036-04-22']));
  await as(customer, () => rpc('decpro_accept_contract', [djContract]));
  assert.equal((await summary()).contracted, 22650 + 5000);
  assert.equal((await db.query('select count(*)::int n from decpro_private.contract_quote_links where contract_id=$1', [djContract])).rows[0].n, 0);
});

test('a disputed or cancelled contract gives the proposal back; withdrawing the dispute counts the contract again', async () => {
  await as(customer, () => rpc('decpro_contract_dispute', [contract, 'Não reconheço este valor', false]));
  assert.equal((await summary()).contracted, 23000 + 5000);
  await as(customer, () => rpc('decpro_contract_dispute', [contract, null, true]));
  assert.equal((await summary()).contracted, 22650 + 5000);
  await as(ua, () => rpc('decpro_contract_transition', [contract, 'cancelled', '2026-12-03T12:00:00Z', 'Cancelado pela cliente']));
  assert.equal((await summary()).contracted, 23000 + 5000);
});

test('a later contract in force takes over a proposal whose linked contract was cancelled', async () => {
  const conversation = (await db.query('select id from conversations where provider_id=$1', [provider])).rows[0].id;
  const again = await as(ua, () => rpc('decpro_create_contract', [conversation, 'Novo contrato Couto', 22800, 'fixed', 0, '2036-04-23']));
  await as(customer, () => rpc('decpro_accept_contract', [again]));
  assert.equal((await summary()).contracted, 22800 + 5000);
});
