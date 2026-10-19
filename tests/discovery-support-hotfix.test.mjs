import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fixture, a, b, ua, ub, customer } from './macrophase-fixture.mjs';
let db, rpc, as, client, event, provider, thread, baseline, policies;
const other = randomUUID(), dormant = randomUUID(), sole = randomUUID();
const image = randomUUID(), privateImage = randomUUID();
const migration = readFileSync('supabase/migrations/202610160003_decpro_discovery_support_hotfix.sql', 'utf8');
const metadata = () => db.query(`select p.oid,p.proname,oidvectortypes(p.proargtypes) types,p.prorettype,p.proretset,p.proargnames,p.proargdefaults::text,p.provolatile,p.proacl::text
 from pg_proc p where p.pronamespace='public'::regnamespace order by p.oid`);
const admin = async (fn, sensitive = false) => {
  await rpc('decpro_issue_admin_challenge', [ua, ua, 600]);
  if (sensitive) await rpc('decpro_issue_sensitive_challenge', [ua, ua]);
  await db.query("select set_config('request.jwt.claim.session_id',$1,false)", [ua]);
  try { return await as(ua, fn); } finally { await db.exec("select set_config('request.jwt.claim.session_id','',false)"); }
};
before(async () => {
  ({ db, rpc, as, client, event } = await fixture({ through: '202610160002_decpro_discovery_support_messages.sql' }));
  baseline = (await metadata()).rows;
  policies = (await db.query(`select polrelid,polname,polcmd,polpermissive,polroles::text,pg_get_expr(polqual,polrelid) qual,pg_get_expr(polwithcheck,polrelid) checks from pg_policy where polname<>'support_enabled_account' order by polrelid,polname`)).rows;
  await db.exec(migration);
  provider = await as(ub, () => rpc('decpro_ensure_workspace_provider', [b]));
  await db.query('insert into auth.users(id,email) values($1,$2),($3,$4)', [other, 'shared@example.test', dormant, 'dormant@example.test']);
  await db.query('insert into organization_members values($1,$2)', [b, other]);
  await db.query("insert into organizations(id,name,status) values($1,'Sole valid member','active')", [sole]);
  await db.query('insert into organization_members values($1,$2),($1,$3)', [sole, ub, dormant]);
  await db.query("insert into decpro_private.closed_accounts values('user',$1,$2,now(),'Previously closed')", [dormant, ua]);
});
after(() => db?.close());

test('logout revocation invalidates both database authorizations even while the sensitive row is unexpired', async () => {
  await admin(async () => {
    assert.equal(await rpc('decpro_has_admin_challenge'), true);
    assert.equal(await rpc('decpro_has_sensitive_challenge'), true);
    await rpc('decpro_revoke_admin_challenge');
    assert.equal(await rpc('decpro_has_admin_challenge'), false);
    assert.equal(await rpc('decpro_has_sensitive_challenge'), false);
    await assert.rejects(rpc('decpro_admin_sensitive_records'), { code: '42501' });
    await assert.rejects(rpc('decpro_admin_companies'), { code: '42501' });
  }, true);
  // Keep this fixture's reused session independent from subsequent admin tests.
  await db.query('delete from decpro_private.sensitive_challenges where session_id=$1', [ua]);
});

test('one-time recovery preserves every public OID, signature/default, return contract, volatility and ACL', async () => {
  const current = (await metadata()).rows;
  for (const original of baseline) {
    const row = current.find(row => row.oid === original.oid);
    assert.ok(row, original.proname);
    // 160002's sensitive wrappers incorrectly defaulted to volatile. Recovery
    // restores the actual pre-barrier volatility for these seven admin readers.
    const sensitive = (await db.query(`select provolatile from pg_proc where pronamespace='decpro_private'::regnamespace and proname=$1 and oidvectortypes(proargtypes)=$2`, ['sensitive_original_' + row.proname, row.types])).rows[0];
    assert.deepEqual(row, { ...original, provolatile: sensitive?.provolatile || original.provolatile }, row.proname);
  }
  const body = (await db.query("select prosrc from pg_proc where oid='public.decpro_send_message(uuid,text)'::regprocedure")).rows[0].prosrc;
  assert.doesNotMatch(body, /enabled_original_|account_enabled/);
  await db.exec("create function public.fixture_future_rpc() returns boolean language sql security definer as $$ select true $$");
  assert.equal((await db.query("select prosrc from pg_proc where oid='public.fixture_future_rpc()'::regprocedure")).rows[0].prosrc.trim(), 'select true');
});

test('only support_enabled_account policies are removed; every other existing policy is identical', async () => {
  assert.equal((await db.query("select 1 from pg_policy where polname='support_enabled_account'")).rows.length, 0);
  const current = (await db.query(`select polrelid,polname,polcmd,polpermissive,polroles::text,pg_get_expr(polqual,polrelid) qual,pg_get_expr(polwithcheck,polrelid) checks from pg_policy order by polrelid,polname`)).rows;
  for (const policy of policies) assert.deepEqual(current.find(p => p.polrelid === policy.polrelid && p.polname === policy.polname), policy);
  assert.equal(current.filter(p => p.polname === 'support_identity_enabled').length, 10);
});

test('ordinary admin pages and owner options require only base challenge; provider partner options require ownership', async () => {
  for (const name of ['decpro_admin_companies', 'decpro_admin_marketplace', 'decpro_admin_manual_registrations', 'decpro_admin_organizations_page', 'decpro_provider_owner_options']) {
    assert.ok(await admin(() => rpc(name)), name);
  }
  assert.ok(await admin(() => rpc('decpro_admin_people', ['clients'])));
  assert.ok(await admin(() => rpc('decpro_admin_company_detail', [b])));
  assert.ok(await admin(() => rpc('decpro_admin_trust_page', ['reviews'])));
  assert.ok(await admin(() => rpc('decpro_admin_moderation_audit')));
  await assert.rejects(admin(() => rpc('decpro_admin_trust_page', ['verification'])), { code: '42501' });
  await assert.rejects(admin(() => rpc('decpro_admin_sensitive_records')), { code: '42501' });
  await assert.rejects(as(ub, () => rpc('decpro_provider_owner_options')), { code: '42501' });
  assert.ok(Array.isArray(await as(ub, () => rpc('decpro_provider_partner_options', [provider]))));
});

test('professional draft/options/save/upload/publish/messages and client event remain functional', async () => {
  assert.equal(await as(ub, () => rpc('decpro_manage_provider', [provider])), true);
  assert.equal(await as(ub, () => rpc('decpro_take_provider_upload', [provider])), true);
  await as(ub, () => db.query("insert into storage.objects(bucket_id,name) values('decpro-providers',$1)", [provider + '/' + image + '.optimized.webp']));
  await as(ub, () => rpc('decpro_save_provider_image', [provider, provider + '/' + image + '.optimized.webp', 'avatar']));
  const data = { professional_name: 'Daniel Fotografias', company_name: 'Daniel Fotografias', category_id: 'photographer', city: 'Assis', state: 'SP', active: true, availability: 'limited', areas: [{ city: 'Palmital', state: 'SP' }] };
  assert.equal(await as(ub, () => rpc('decpro_save_publish_provider', [data, b, provider, true])), provider);
  await as(ub, () => rpc('decpro_set_public_provider', [provider, 'daniel-fotografias', true, false, false]));
  assert.equal((await rpc('decpro_public_search', ['DANIEL fotografias'])).total, 1);
  thread = await as(customer, () => rpc('decpro_start_conversation', [provider]));
  await as(customer, () => rpc('decpro_send_message', [thread, 'Solicitar fotografia']));
  assert.equal((await as(ub, () => rpc('decpro_message_inbox_state'))).unread, 1);
  await as(ub, () => rpc('decpro_send_message', [thread, 'Tenho disponibilidade']));
  assert.equal(await admin(() => rpc('decpro_conversation_member', [thread])), false);
  assert.equal((await admin(() => db.query('select * from messages where conversation_id=$1', [thread]))).rows.length, 0);
  assert.ok(await as(customer, () => rpc('decpro_planning_summary', [event])));
  assert.equal((await as(ub, () => db.query('select * from events where id=$1', [event]))).rows.length, 0);
});

test('company normalization and unnamed presentation draft preserve existing business rules', async () => {
  for (const name of ['Daniel Fotografias', 'daniel fotografias', 'DANIEL   FOTOGRAFIAS']) assert.equal(await rpc('decpro_company_name_available', [name]), false);
  assert.equal(await rpc('decpro_company_name_available', ['Daniel Fotografias Assis']), true);
  const draft = await as(ua, () => rpc('decpro_ensure_workspace_provider', [a]));
  assert.equal((await db.query('select active,category_id from provider_profiles where id=$1', [draft])).rows[0].active, false);
  await assert.rejects(db.query('update provider_profiles set company_name=null where id=$1', [draft]), { code: '23502' });
  await assert.rejects(db.query("update provider_profiles set company_name='' where id=$1", [draft]), { code: '23514' });
});

test('CPF uses only explicit linked client identity, masks lists, audits reveal and returns null for missing/ambiguous', async () => {
  await db.query("update clients set document_number='529.982.247-25' where id=$1", [client]);
  await db.query("update organizations set document_number='11222333000181' where id=$1", [a]);
  let users = await admin(() => rpc('decpro_admin_sensitive_records', ['users']), true);
  assert.equal(users.rows.find(r => r.id === customer).document, '***.***.***-25');
  assert.equal(users.rows.find(r => r.id === ub).document, null);
  assert.doesNotMatch(JSON.stringify(users), /52998224725|encrypted_password|refresh_token|access_token/);
  await db.exec("update decpro_private.sensitive_challenges set expires_at=now()-interval '1 second'");
  await assert.rejects(admin(() => rpc('decpro_admin_reveal_user_document', [customer])), { code: '42501' });
  assert.equal(await admin(() => rpc('decpro_admin_reveal_user_document', [customer]), true), '52998224725');
  assert.ok((await db.query("select 1 from decpro_admin_activity where action='sensitive_user_document_revealed' and details->>'user_id'=$1", [customer])).rows.length);
  const duplicate = (await db.query("insert into clients(organization_id,full_name,linked_user_id,document_number) values($1,'Same linked person',$2,'11144477735') returning id", [b, customer])).rows[0].id;
  users = await admin(() => rpc('decpro_admin_sensitive_records', ['users']), true);
  assert.equal(users.rows.find(r => r.id === customer).document, null);
  assert.equal(await admin(() => rpc('decpro_admin_reveal_user_document', [customer]), true), null);
  await db.query('update clients set document_number=null where id=$1', [duplicate]);
});

test('closed stale JWT loses private Storage CRUD; shared enabled member, public assets and history survive', async () => {
  const site = (await db.query("insert into event_sites(organization_id,event_id,slug,title,status,privacy) values($1,$2,'public-regression-event','Public regression event','published','public') returning id", [a, event])).rows[0].id;
  const publicSiteImage = a + '/' + site + '/' + randomUUID() + '.optimized.webp';
  await db.query('update event_sites set cover_path=$1 where id=$2', [publicSiteImage, site]);
  await db.query("insert into storage.objects(bucket_id,name) values('decpro-event-sites',$1)", [publicSiteImage]);
  const path = b + '/' + privateImage + '.optimized.webp';
  await as(ub, () => db.query("insert into storage.objects(bucket_id,name) values('decpro-assets',$1)", [path]));
  const verification = provider + '/' + randomUUID() + '.optimized.webp';
  await as(ub, () => db.query("insert into storage.objects(bucket_id,name) values('decpro-verification',$1)", [verification]));
  assert.equal((await as(ub, () => db.query('select * from storage.objects where name=$1', [verification]))).rows.length, 1);
  await db.exec("update decpro_private.sensitive_challenges set expires_at=now()-interval '1 second'");
  assert.equal((await admin(() => db.query('select * from storage.objects where name=$1', [verification]))).rows.length, 0);
  const snapshot = async () => (await db.query('select jsonb_agg(to_jsonb(m) order by id) rows from messages m')).rows;
  const before = await snapshot();
  await admin(() => rpc('decpro_admin_close_account', ['user', ub, 'EXCLUIR', 'Local closure regression']), true);
  assert.deepEqual(await snapshot(), before);
  assert.equal((await db.query('select status from organizations where id=$1', [b])).rows[0].status, 'active');
  assert.equal((await db.query('select status from organizations where id=$1', [sole])).rows[0].status, 'blocked');
  assert.equal(await as(other, () => rpc('decpro_can_operate', [b])), true);
  assert.equal(await as(ub, () => rpc('decpro_can_operate', [b])), false);
  assert.equal((await as(ub, () => db.query('select * from organization_members'))).rows.length, 0);
  assert.equal((await as(ub, () => db.query('select * from storage.objects where name=$1', [path]))).rows.length, 0);
  assert.equal((await as(ub, () => db.query('select * from storage.objects where name=$1', [verification]))).rows.length, 0);
  await assert.rejects(as(ub, () => db.query("insert into storage.objects(bucket_id,name) values('decpro-providers',$1)", [provider + '/' + randomUUID() + '.optimized.webp'])), { code: '42501' });
  assert.equal((await as(ub, () => db.query("update storage.objects set name=name where name=$1 returning *", [path]))).rows.length, 0);
  assert.equal((await as(ub, () => db.query('delete from storage.objects where name=$1 returning *', [path]))).rows.length, 0);
  assert.equal((await as(other, () => db.query('select * from storage.objects where name=$1', [path]))).rows.length, 1);
  assert.equal((await as(ub, () => db.query('select * from storage.objects where name=$1', [provider + '/' + image + '.optimized.webp']))).rows.length, 1, 'published shared business image remains truly public');
  assert.equal((await as(ub, () => db.query('select * from storage.objects where name=$1', [publicSiteImage]))).rows.length, 1, 'public event cover remains readable');
  await db.query("update event_sites set privacy='private' where id=$1", [site]);
  assert.equal((await as(ub, () => db.query('select * from storage.objects where name=$1', [publicSiteImage]))).rows.length, 0, 'private site does not inherit public read');
  assert.equal((await rpc('decpro_public_search', ['Daniel Fotografias'])).total, 1);
  await assert.rejects(as(ub, () => rpc('decpro_send_message', [thread, 'Stale JWT mutation'])), { code: '42501' });
  await assert.rejects(as(ub, () => rpc('decpro_privacy_export')), { code: '42501' });
  assert.equal((await db.query('select count(*)::int n from auth.users where id=$1', [ub])).rows[0].n, 1);
});
