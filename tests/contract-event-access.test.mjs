import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, a, b, ua, ub, customer } from './macrophase-fixture.mjs';

// Contracted provider (team b) reaches only the client's event named on the contract, while it is in force.
let db, rpc, as, provider, contract, wedding, birthday;
const access = (user, event, priv = false) => as(user, () => rpc('decpro_planning_event_access', [event, priv]));
before(async () => {
  ({ db, rpc, as } = await fixture());
  await db.query("update client_profiles set event_date='2036-05-10' where user_id=$1", [customer]);
  wedding = await as(customer, () => rpc('decpro_client_save_event', [null, { name: 'Casamento', event_type: 'Casamento', event_date: '2036-05-10', city: 'Assis', state: 'SP' }]));
  provider = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'ceremonial','Team B','Team B','Assis','SP',true) returning id", [b])).rows[0].id;
  contract = (await db.query("insert into client_contracts(client_id,provider_id,organization_id,description,total,deposit_type,deposit_value,deposit_amount,final_due_date,source_kind,status) values($1,$2,$3,'Cerimonial',1000,'fixed',0,0,'2036-05-01','portal','proposed') returning id", [customer, provider, b])).rows[0].id;
  await as(customer, () => rpc('decpro_accept_contract', [contract]));
  birthday = await as(customer, () => rpc('decpro_client_save_event', [null, { name: 'Aniversário', event_type: 'Aniversário', event_date: '2036-08-20', city: 'Assis', state: 'SP' }]));
});
after(() => db?.close());

test('confirming with a single event links it automatically', async () => {
  assert.equal((await db.query('select client_event_id from client_contracts where id=$1', [contract])).rows[0].client_event_id, wedding);
  assert.equal(await access(ub, wedding), true);
});

test('the contracted provider never reaches another event of the same client', async () => {
  assert.equal(await access(ub, birthday), false);
  await as(customer, () => rpc('decpro_client_share_planning', [contract, true]));
  assert.equal(await access(ub, wedding, true), true);
  assert.equal(await access(ub, birthday, true), false);
  // A company with no contract sees neither.
  assert.equal(await access(ua, wedding), false);
});

test('the client moves the contract to another event; only that one opens', async () => {
  await as(customer, () => rpc('decpro_client_contract_event', [contract, birthday]));
  assert.equal(await access(ub, birthday), true);
  assert.equal(await access(ub, wedding), false);
  await assert.rejects(as(ub, () => rpc('decpro_client_contract_event', [contract, wedding])), /Client required/);
  const foreign = (await db.query("select id from events where name='Fixture event'")).rows[0].id;
  await assert.rejects(as(customer, () => rpc('decpro_client_contract_event', [contract, foreign])), /Foreign event/);
});

for (const status of ['completed', 'breached', 'cancelled']) test(`access ends when the contract is ${status}`, async () => {
  // Status checks (such as the outstanding balance on completion) are not the subject here.
  await db.exec('set session_replication_role=replica');
  await db.query('update client_contracts set status=$2 where id=$1', [contract, status]);
  try {
    assert.equal(await access(ub, birthday), false);
    assert.equal(await access(ub, birthday, true), false);
  } finally { await db.query("update client_contracts set status='confirmed' where id=$1", [contract]); await db.exec('set session_replication_role=default'); }
});

test('signed contracts accept the event link and guest sharing as operational changes', async () => {
  await db.query("update client_contracts set signature_state='reviewed' where id=$1", [contract]).catch(() => {});
  const state = (await db.query('select signature_state from client_contracts where id=$1', [contract])).rows[0].signature_state;
  assert.notEqual(state, 'legacy');
  await as(customer, () => rpc('decpro_client_contract_event', [contract, wedding]));
  await as(customer, () => rpc('decpro_client_share_planning', [contract, false]));
  assert.equal((await db.query('select client_event_id from client_contracts where id=$1', [contract])).rows[0].client_event_id, wedding);
});

test('confirming a signed contract fills the event link without tripping the immutability guard', async () => {
  // Another provider (team a), so the first contract's date capacity is not involved.
  const second = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active) values($1,'dj','Team A','Team A','Assis','SP',true) returning id", [a])).rows[0].id;
  const other = (await db.query("insert into client_contracts(client_id,provider_id,organization_id,description,total,deposit_type,deposit_value,deposit_amount,final_due_date,source_kind,status) values($1,$2,$3,'Segundo',500,'fixed',0,0,'2036-05-01','portal','proposed') returning id", [customer, second, a])).rows[0].id;
  await db.query("update client_contracts set signature_state='reviewed' where id=$1", [other]);
  // With two events there is nothing to link automatically; with one event the trigger fills it.
  await db.query("update events set status='cancelado' where id=$1", [birthday]);
  try {
    await as(customer, () => rpc('decpro_accept_contract', [other]));
    assert.equal((await db.query('select client_event_id from client_contracts where id=$1', [other])).rows[0].client_event_id, wedding);
  } finally { await db.query("update events set status='planejamento' where id=$1", [birthday]).catch(() => {}); }
});
