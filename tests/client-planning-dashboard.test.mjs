import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, a, b, ua, customer } from './macrophase-fixture.mjs';

// The rewritten client branch must answer exactly what the per-row access functions answered.
const OLD = '202612030002_romam_contract_event_access.sql';
async function scenario({ through } = {}) {
  const { db, rpc, as, event } = await fixture({ through });
  await db.query("update client_profiles set event_date='2036-05-10' where user_id=$1", [customer]);
  await db.query("update events set event_date=current_date+40 where id=$1", [event]);
  const own = await as(customer, () => rpc('decpro_client_save_event', [null, { name: 'Casamento', event_type: 'Casamento', event_date: '2036-05-10', city: 'Assis', state: 'SP' }]));
  const personal = (await db.query('select organization_id from events where id=$1', [own])).rows[0].organization_id;
  const other = (await db.query("insert into clients(organization_id,full_name) values($1,'Someone else') returning id", [b])).rows[0].id;
  const foreign = (await db.query("insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values($1,$2,'Other client','X','Casamento',current_date+5,'V') returning id", [b, other])).rows[0].id;
  const task = (org, ev, title, visibility, due) => db.query("insert into event_tasks(organization_id,event_id,title,description,status,visibility,due_date) values($1,$2,$3,$3,'pendente',$4,$5)", [org, ev, title, visibility, due]);
  const day = (org, ev, activity, visibility) => db.query("insert into event_day_schedule(organization_id,event_id,activity,start_time,visibility) values($1,$2,$3,'10:00',$4)", [org, ev, activity, visibility]);
  // Template tasks share due dates and tie-break by random ids: keep only the scenario's own rows.
  await db.query('delete from event_tasks');
  await db.query('delete from event_day_schedule');
  await task(a, event, 'Linked internal', 'internal', '2020-01-01');
  await task(a, event, 'Linked shared', 'client', '2020-01-02');
  await task(personal, own, 'Own internal', 'internal', null);
  await task(b, foreign, 'Foreign shared', 'client', '2020-01-03');
  await day(a, event, 'Linked internal day', 'internal');
  await day(a, event, 'Linked client day', 'client');
  await day(b, foreign, 'Foreign day', 'client');
  const client = await as(customer, () => rpc('decpro_planning_dashboard', [null]));
  const org = await as(ua, () => rpc('decpro_planning_dashboard', [a]));
  await db.close();
  // Ids are random per database; compare the content.
  const strip = value => JSON.parse(JSON.stringify(value, (key, v) => ['id', 'event_id'].includes(key) ? undefined : v));
  return { client: strip(client), org: strip(org) };
}

test('client and organization dashboards are unchanged by the rewrite', async () => {
  const [before, after] = [await scenario({ through: OLD }), await scenario()];
  assert.deepEqual(after.client, before.client);
  assert.deepEqual(after.org, before.org);
  // Sanity: the scenario exercises hidden, visible and foreign rows.
  const titles = after.client.upcoming.map(t => t.title);
  assert.ok(titles.includes('Linked shared') && !titles.includes('Linked internal') && !titles.includes('Foreign shared'));
  assert.ok(after.client.overdue_tasks >= 1);
});
