import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID, createHash } from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fixture, a, b, ua, ub, customer } from './macrophase-fixture.mjs';
import { categoryLoader } from '../scripts/category-preview.mjs';

const migration = 'supabase/migrations/202610160001_decpro_platform_controls_hotfix.sql';
const previousMigration = 'supabase/migrations/202610150002_decpro_platform_controls.sql';
let db, rpc, as, manual, oldPaid, saas, oldHash;
const sql = readFileSync(migration, 'utf8');
async function admin(fn) {
  await rpc('decpro_issue_admin_challenge', [ua, ua, 600]);
  await db.query("select set_config('request.jwt.claim.session_id',$1,false)", [ua]);
  try { return await as(ua, fn); } finally { await db.exec("select set_config('request.jwt.claim.session_id','',false)"); }
}
async function anon(fn) {
  await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)");
  try { return await fn(); } finally { await db.exec('reset role'); }
}
const toggle = (key, value) => admin(() => rpc('decpro_admin_set_platform_setting', [key, value]));
const page = (category = 'fotografos', region = 'assis-sp', n = 1) => anon(() => rpc('decpro_public_local_page', [category, region, n]));
const discover = (n = 1) => as(customer, () => rpc('decpro_discover_catalog_providers', ['photographer', 'Assis', 'SP', '', false, null, null, '', null, false, 'recommended', n]));
const snapshot = async () => {
  const rows = {};
  for (const table of ['auth.users','organizations','provider_profiles','subscriptions','organization_access','client_contracts','contract_payments','transactions','conversations','provider_reviews','provider_partnerships','decpro_admin_activity','platform_settings']) rows[table] = (await db.query('select to_jsonb(t) as row from ' + table + ' t order by to_jsonb(t)::text')).rows;
  return rows;
};
async function organization() {
  const user = randomUUID(); await db.query('insert into auth.users(id,email) values($1,$2)', [user, user + '@example.test']);
  const id = await as(user, () => rpc('create_organization', ['Cadastro do hotfix', '52998224725', '18999999999', 'Endereço de teste']));
  await as(user, () => rpc('decpro_initialize_workspace_provider', ['photographer']));
  return { user, id };
}
before(async () => {
  ({ db, rpc, as } = await fixture({ through: '202610150002_decpro_platform_controls.sql' }));
  oldHash = createHash('sha256').update(readFileSync(previousMigration)).digest('hex');
  await toggle('manual_access_mode', true); manual = await organization(); oldPaid = await organization();
  // Reproduce historical state allowed by the already-applied guard's NULL-UID
  // bypass, then preserve it. The hotfix must prevent NEW approval, not erase data.
  await db.query("update subscriptions set plan='annual',payment_status='paid',approved_at=now(),approved_by=$1 where organization_id=$2", [ua, oldPaid.id]);
  await toggle('manual_access_mode', false); await toggle('show_demo_profiles', false);
  // The documented emergency hotfix is already present before the new migration.
  await db.exec(`create or replace function public.decpro_record_manual_access() returns trigger language plpgsql security definer set search_path='' as $$ begin
   if new.status='active' and old.status is distinct from new.status and exists(select 1 from public.organization_access where organization_id=new.id and registration_mode='manual') then
    perform public.decpro_assert_platform_admin();update public.organization_access set granted_at=now(),granted_by=auth.uid() where organization_id=new.id and registration_mode='manual';
   end if;return new;end $$;`);
  const before = await snapshot(); await db.exec(sql); assert.deepEqual(await snapshot(), before);
});
after(() => db?.close());

test('hotfix applies over existing tables/functions/wrappers AND the emergency hotfix; does not reset flags or rows', async () => {
  assert.equal((await admin(() => rpc('decpro_admin_platform_settings'))).manual_access_mode, false);
  await toggle('show_demo_profiles', true); const before = await snapshot(); await db.exec(sql); assert.deepEqual(await snapshot(), before);
  assert.equal(createHash('sha256').update(readFileSync(previousMigration)).digest('hex'), oldHash);
  assert.doesNotMatch(sql, /drop\s+table|delete\s+from|truncate|pg_get_functiondef|prosrc/i);
});

test('1–6/8–9: no real offers + demos ON produces five; OFF empty; new/inactive categories and sitemap/SEO stay separate', async () => {
  const sitemap = await anon(() => rpc('decpro_public_index_page'));
  const on = await page(); assert.equal(on.real_total, 0); assert.equal(on.demo_total, 5); assert.equal(on.total, 5); assert.equal(on.rows.length, 5); assert.equal(on.indexable, false);
  assert.deepEqual(await anon(() => rpc('decpro_public_index_page')), sitemap);
  const counts = (await db.query('select count(*)::integer as n from provider_profiles')).rows[0].n;
  await db.exec("insert into provider_categories(id,name,display_name,slug,active) values('hotfix_new','Categoria futura','Categoria futura','categoria-hotfix',true)");
  assert.equal((await page('categoria-hotfix')).rows.length, 5);
  await db.exec("update provider_categories set active=false where id='hotfix_new'"); assert.equal(await page('categoria-hotfix'), null);
  assert.equal((await db.query('select count(*)::integer as n from provider_profiles')).rows[0].n, counts);
  await toggle('show_demo_profiles', false); const off = await page(); assert.equal(off.total, 0); assert.deepEqual(off.rows, []);
  await toggle('show_demo_profiles', true);
});

test('5/29: public demonstration no longer depends on a nullable real-page wrapper', async () => {
  const definition = (await db.query("select pg_get_functiondef('public.decpro_real_public_local_page(text,text,integer)'::regprocedure) as body")).rows[0].body;
  await db.exec("create or replace function public.decpro_real_public_local_page(p_category text,p_region text,p_page integer default 1) returns jsonb language sql security definer set search_path='' as $$ select null::jsonb $$");
  try { assert.equal((await page()).rows.length, 5); } finally { await db.exec(definition); }
});

test('public validation and rate limits still apply to BOTH demos and real profiles', async () => {
  for (const args of [[null,'assis-sp'],['fotografos',null],['missing','assis-sp'],['fotografos','bad/region']]) assert.equal(await anon(() => rpc('decpro_public_local_page', args)), null);
  const demo = (await page()).rows[0];
  const definition = (await db.query("select pg_get_functiondef('public.decpro_public_attempt(text,text)'::regprocedure) as body")).rows[0].body;
  await db.exec("create or replace function public.decpro_public_attempt(p_kind text,p_token text) returns boolean language sql security definer set search_path='' as $$ select false $$");
  try { assert.equal(await page(), null); assert.equal(await anon(() => rpc('decpro_public_profile', [demo.slug])), null); } finally { await db.exec(definition); }
});

test('10: current and legacy analytics use zero REAL results despite five visible demos; supply/availability unchanged', async () => {
  const before = await snapshot();
  const total = (await discover()).total; assert.equal(total, 5);
  assert.equal((await as(customer, () => rpc('decpro_discover_trusted_providers', ['photographer','Assis','SP']))).total, 5);
  const stats = (await db.query("select sum(result_sum)::integer as real,sum(empty_searches)::integer as empty from marketplace_search_daily where category_id='photographer' and city='assis'")).rows[0];
  assert.equal(stats.real, 0); assert.equal(stats.empty, 2);
  assert.deepEqual(await snapshot(), before);
});

test('7: public/catalog real-first order, real totals and all page boundaries remain consistent', async () => {
  await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,public_discovery,public_slug) select $1,'photographer','Z Real '||lpad(n::text,2,'0'),'Z Real '||n,'Assis','SP',true,true,'hotfix-real-'||n from generate_series(1,15) n", [ub]);
  const first = await page(), second = await page('fotografos','assis-sp',2); assert.equal(first.total, 20); assert.equal(first.real_total, 15); assert.equal(first.indexable, true);
  const all = [...first.rows,...second.rows]; assert.equal(all.length, 20); assert.equal(new Set(all.map(p => p.id)).size, 20);
  assert.ok(all.slice(0,15).every(p => !p.is_demo)); assert.ok(all.slice(15).every(p => p.is_demo === true));
  const catalog = [...(await discover()).rows,...(await discover(2)).rows]; assert.equal(catalog.length, 20); assert.ok(catalog.slice(0,15).every(p => !p.is_demo)); assert.ok(catalog.slice(15).every(p => p.is_demo === true));
  const index = await anon(() => rpc('decpro_public_index_page')); assert.ok(index.rows.includes('/fotografos/assis-sp')); assert.ok(index.rows.every(p => !p.includes('/demo-')));
});

test('public real DTO/portfolio/reviews/privacy match preserved real helper; demo DTO remains separate and noindex', async () => {
  const real = (await page()).rows[0];
  await db.query("update provider_profiles set commercial_email='private@example.test',public_email=false,public_address='PRIVATE_ADDRESS',address_visible=false,phone='18999999999',public_phone=false,whatsapp='18999999999',public_whatsapp=false where id=$1", [real.id]);
  for (let i = 0; i < 15; i++) await db.query('insert into provider_portfolio(provider_id,image_path,caption) values($1,$2,$3)', [real.id, real.id+'/'+randomUUID()+'.optimized.webp', 'Foto '+i]);
  for (const p of [1,2]) {
    const dto = await anon(() => rpc('decpro_public_profile', [real.slug,p]));
    assert.deepEqual(dto, await rpc('decpro_real_public_profile', [real.slug,p]));
    assert.equal(dto.portfolio.length, p===1 ? 12 : 3); assert.equal(dto.portfolio_total, 15); assert.equal(dto.presentation.commercial_email, null); assert.equal(dto.presentation.public_address, null); assert.equal(dto.phone, null); assert.equal(dto.whatsapp, null);
    assert.doesNotMatch(JSON.stringify(dto), /PRIVATE_ADDRESS|private@example.test|owner_user_id|organization_id/);
  }
  const demo = (await page('fotografos','assis-sp',2)).rows.find(p => p.is_demo);
  const dto = await anon(() => rpc('decpro_public_profile', [demo.slug])); assert.equal(dto.is_demo, true); assert.equal(dto.trust.review_count, 0); assert.equal(dto.trust.verified, false);
  const metadata = categoryLoader({ '@/lib/growth/data': { publicProfile: async () => dto }, '@/lib/public-data': { siteOrigin: () => 'https://example.test' } })('src/app/p/[slug]/page.tsx');
  assert.equal((await metadata.generateMetadata({ params: Promise.resolve({ slug: demo.slug }) })).robots.index, false);
});

test('2: generator remains private, deterministic, five per live category, with no fictitious commercial records', async () => {
  const rows = (await db.query('select decpro_demo_providers() as p')).rows.map(r => r.p);
  for (const {id} of (await db.query('select id from provider_categories where active')).rows) assert.equal(rows.filter(p => p.category_id===id).length, 5);
  assert.deepEqual((await db.query('select decpro_demo_providers() as p')).rows.map(r => r.p), rows);
  for (const p of rows) { assert.equal(p.is_demo, true); assert.equal(p.date_availability, 'unknown'); assert.equal(p.starting_price, null); }
});

test('16–17/26–29: settings protected, admin challenge required, public RPC grants intact, internal helpers denied even to service role', async () => {
  for (const actor of [customer,ub,ua]) await assert.rejects(as(actor, () => rpc('decpro_admin_set_platform_setting', ['show_demo_profiles',true])), /denied/i);
  await toggle('show_demo_profiles', true);
  for (const table of ['platform_settings','organization_access']) for (const role of ['anon','authenticated','service_role']) {
    await db.exec('set role '+role);
    try { await assert.rejects(db.query('select * from '+table), /permission denied/); await assert.rejects(db.query('update '+table+' set '+(table==='platform_settings'?'show_demo_profiles=true':"registration_mode='saas'")), /permission denied/); } finally { await db.exec('reset role'); }
  }
  for (const fn of ['decpro_demo_providers','decpro_real_public_local_page','decpro_real_public_profile','decpro_rank_catalog_providers','decpro_rank_real_catalog_providers','decpro_record_manual_access','decpro_guard_manual_subscription']) {
    for (const role of ['anon','authenticated','service_role']) assert.ok((await db.query("select not has_function_privilege($1,oid,'execute') as denied from pg_proc where proname=$2", [role,fn])).rows.every(row => row.denied));
  }
  await anon(() => assert.rejects(rpc('decpro_demo_providers'), /permission denied/));
  assert.equal((await page()).rows.length, 12);
});

test('25: exact workspace membership, legacy SaaS fallback, and multi-workspace compatibility fails closed', async () => {
  const user = randomUUID(); await db.query('insert into auth.users(id,email) values($1,$2)', [user,user+'@example.test']);
  await db.query('insert into organization_members(organization_id,user_id) values($1,$2),($3,$2)', [a,user,manual.id]);
  assert.equal(await as(user, () => rpc('decpro_registration_access', [a])), 'saas');
  assert.equal(await as(user, () => rpc('decpro_registration_access', [manual.id])), 'manual');
  await assert.rejects(as(user, () => rpc('decpro_registration_access')), /Explicit workspace required/);
  await assert.rejects(as(user, () => rpc('decpro_registration_access', [b])), /membership required/);
  await assert.rejects(as(user, () => rpc('decpro_registration_access', [randomUUID()])), /membership required/);
  await assert.rejects(anon(() => rpc('decpro_registration_access', [a])), /permission denied/);
  assert.equal((await db.query('select count(*)::integer as n from organization_access where organization_id=$1',[a])).rows[0].n, 0);
  const calls = [], selected = manual.id;
  const { registrationAccess } = categoryLoader()('src/lib/registration-access.ts');
  assert.equal(await registrationAccess({ rpc: async (name,args) => { calls.push(args); return { data: 'manual' }; } }, selected), 'manual');
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ p_organization_id: selected }]);
});

test('24: manual grant trigger does not assert admin for SaaS/legacy maintenance; manual activation still requires admin', async () => {
  // Isolate the AFTER trigger from the unrelated BEFORE organization guard to
  // prove the scope of the emergency fix without weakening production guards.
  await db.exec('create table hotfix_status_probe(id uuid,status text);grant select,update on hotfix_status_probe to authenticated;create trigger probe after update of status on hotfix_status_probe for each row execute function decpro_record_manual_access()');
  await db.query("insert into hotfix_status_probe values($1,'pending'),($2,'pending')", [a,manual.id]);
  await as(ub, () => db.query("update hotfix_status_probe set status='active' where id=$1", [a]));
  await assert.rejects(as(ub, () => db.query("update hotfix_status_probe set status='active' where id=$1", [manual.id])), /denied/i);
  await assert.rejects(db.query("update hotfix_status_probe set status='active' where id=$1", [manual.id]), /denied/i);
});

test('18/24: normal SaaS plan/payment/activation works and never receives a manual grant', async () => {
  await toggle('manual_access_mode', false); saas = await organization();
  assert.equal(await as(saas.user, () => rpc('decpro_registration_access', [saas.id])), 'saas');
  await as(saas.user, () => rpc('select_subscription_plan', ['monthly']));
  await admin(() => rpc('admin_confirm_payment', [saas.id])); await admin(() => rpc('decpro_admin_set_workspace_access', [saas.id,'active']));
  assert.equal(await as(saas.user, () => rpc('decpro_can_operate', [saas.id])), true);
  assert.equal((await db.query('select granted_at from organization_access where organization_id=$1',[saas.id])).rows[0].granted_at, null);
  assert.equal((await db.query('select payment_status from subscriptions where organization_id=$1',[saas.id])).rows[0].payment_status, 'paid');
});

test('19–23: manual pending is private; admin releases without money/paid subscription; toggles and historical paid rows preserved', async () => {
  const paidBefore = (await db.query('select * from subscriptions where organization_id=$1',[oldPaid.id])).rows[0];
  assert.equal(await as(manual.user, () => rpc('decpro_can_operate',[manual.id])), false);
  await assert.rejects(as(manual.user, () => rpc('decpro_admin_set_workspace_access',[manual.id,'active'])), /denied/i);
  const paymentsBefore = await snapshot();
  await admin(() => rpc('decpro_admin_set_workspace_access',[manual.id,'active']));
  const access = (await db.query('select * from organization_access where organization_id=$1',[manual.id])).rows[0]; assert.ok(access.granted_at); assert.equal(access.granted_by,ua);
  assert.equal(await as(manual.user, () => rpc('decpro_can_operate',[manual.id])), true);
  assert.equal((await db.query('select payment_status from subscriptions where organization_id=$1',[manual.id])).rows[0].payment_status, 'awaiting_plan');
  const after = await snapshot(); assert.deepEqual(after.contract_payments,paymentsBefore.contract_payments); assert.deepEqual(after.transactions,paymentsBefore.transactions);
  await toggle('manual_access_mode',true); await toggle('manual_access_mode',false);
  assert.equal(await as(manual.user, () => rpc('decpro_registration_access',[manual.id])), 'manual'); assert.equal(await as(manual.user, () => rpc('decpro_can_operate',[manual.id])),true);
  assert.deepEqual((await db.query('select * from subscriptions where organization_id=$1',[oldPaid.id])).rows[0],paidBefore);
});

test('manual subscriptions cannot become billing through browser RPC, admin RPC, service role, or owner/internal NULL-UID writes', async () => {
  const before = (await db.query('select * from subscriptions where organization_id=$1',[manual.id])).rows[0];
  await assert.rejects(admin(() => rpc('admin_confirm_payment',[manual.id])), /Manual access cannot/);
  await assert.rejects(admin(() => db.query("update subscriptions set plan='annual',payment_status='paid',approved_at=now(),approved_by=$1 where organization_id=$2",[ua,manual.id])), /permission denied/);
  await assert.rejects(db.query("update subscriptions set plan='annual',payment_status='paid',approved_at=now() where organization_id=$1",[manual.id]), /Manual access cannot/);
  await assert.rejects(db.query('update subscriptions set organization_id=$1 where organization_id=$2',[randomUUID(),manual.id]), /identity cannot change/);
  // Model a privileged SQL service writer locally: BYPASSRLS must not bypass a trigger.
  await db.exec('alter role service_role bypassrls;grant select,update on subscriptions to service_role;set role service_role');
  try { await assert.rejects(db.query("update subscriptions set payment_status='paid' where organization_id=$1",[manual.id]), /Manual access cannot/); } finally { await db.exec('reset role;revoke select,update on subscriptions from service_role;alter role service_role nobypassrls'); }
  assert.deepEqual((await db.query('select * from subscriptions where organization_id=$1',[manual.id])).rows[0],before);
  await db.query('update subscriptions set payment_status=payment_status where organization_id=$1',[oldPaid.id]);
  // Administrative blocking/releasing remains legitimate and separate from billing.
  await admin(() => rpc('decpro_admin_set_workspace_access',[manual.id,'blocked'])); await admin(() => rpc('decpro_admin_set_workspace_access',[manual.id,'active']));
  // Optional transport metadata must not become an assumed remote schema field.
  await db.exec('create table hotfix_subscription_probe(organization_id uuid,plan text,payment_status text,approved_at timestamptz,approved_by uuid);create trigger probe before insert or update on hotfix_subscription_probe for each row execute function decpro_guard_manual_subscription()');
  await db.query("insert into hotfix_subscription_probe(organization_id,payment_status) values($1,'awaiting_plan')",[manual.id]);
  await assert.rejects(db.query("update hotfix_subscription_probe set payment_status='paid'"), /Manual access cannot/);
});

test('11–15: every commercial Server Action rejects is_demo=true even with valid UUIDs before any identity/RPC', async () => {
  const forbidden = () => { throw Error('Must not reach a real commercial flow'); };
  const load = categoryLoader({ '@/lib/auth': { requireIdentity: forbidden }, '@/lib/workspace/access': { requireActiveWorkspace: forbidden }, '@/lib/marketplace/data': { clientIdentity: forbidden, rpc: forbidden }, '@/lib/marketplace/provider-access': { providerIdentity: forbidden }, '@/lib/marketplace/managed-provider': { managedProvider: forbidden } });
  const targets = {
    'src/app/cliente/actions.ts':['favorite','startConversation','acceptContract','reportPayment'],
    'src/app/comercial/actions.ts':['requestCommercialQuote','createCommercialProposal','respondClientProposal'],
    'src/app/provider-actions.ts':['createContract','setPartner','confirmContractPayment','addInstallment'],
    'src/app/partnership-actions.ts':['requestPartnership','respondPartnership'],
    'src/app/trust-actions.ts':['submitReview','saveSchedule','setDateBlock','completeService'],
    'src/app/contratos/actions.ts':['createManagedContract','recordContractReceipt','confirmReceipt','changeContractState'],
  };
  const form = new FormData(); form.set('is_demo','true'); for (const k of ['provider_id','contract_id','partner_id','payment_id','conversation_id']) form.set(k,randomUUID());
  for (const [file,names] of Object.entries(targets)) for (const name of names) assert.match((await load(file)[name]({},form)).error,/Este é um perfil demonstrativo/);
  const quote = load('src/app/comercial/actions.ts'); assert.match((await quote.saveCommercialLead({is_demo:true},null)).error,/demonstrativo/); assert.match((await quote.saveCommercialProposal(randomUUID(),1,{is_demo:true})).error,/demonstrativo/);
  const intake = load('src/app/eventos/novo/actions.ts'); assert.match((await intake.saveEventIntake({services:{photographer:{is_demo:true,provider_id:randomUUID()}}},null,true)).error,/demonstrativo/);
});

test('recommendation cards identify demos and never offer selection/contact into event or commercial flows', () => {
  let state = 0;
  const real = { id: randomUUID(), company_name: 'Profissional real', professional_name: 'Pessoa', city: 'Assis', state: 'SP', description: 'Serviço real', starting_price: null, whatsapp: null, trust: { review_count: 0, verified: false } };
  const demo = { ...real, id: 'demo-example', is_demo: true, public_slug: 'demo-example', company_name: 'Demonstração' };
  const load = categoryLoader({ react: { ...React, useEffect() {}, useTransition: () => [false, () => {}], useState: value => [++state === 2 ? { rows: [demo,real], total: 2 } : value, () => {}] } });
  const html = renderToStaticMarkup(React.createElement(load('src/components/events/recommendations.tsx').Recommendations, { category: 'photographer', city: 'Assis', state: 'SP', budget: '', onSelect() {} }));
  const demoCard = html.match(/<article[^>]*>.*?<\/article>/g).find(card => card.includes('Perfil demonstrativo'));
  assert.match(demoCard, /Este é um perfil demonstrativo/); assert.match(demoCard, /href="\/p\/demo-example"/); assert.doesNotMatch(demoCard, /<button|wa\.me|Selecionar profissional/);
  assert.equal((html.match(/Selecionar profissional/g) || []).length, 1);
});
