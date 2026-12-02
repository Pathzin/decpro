import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fixture, a, ua, ub, customer } from './macrophase-fixture.mjs';
import { categoryLoader } from '../scripts/category-preview.mjs';

let db, rpc, as;
before(async () => { ({ db, rpc, as } = await fixture()); });
after(() => db?.close());
async function admin(fn) {
  await rpc('decpro_issue_admin_challenge', [ua, ua, 600]);
  await rpc('decpro_issue_sensitive_challenge',[ua,ua]);
  await db.query("select set_config('request.jwt.claim.session_id',$1,false)", [ua]);
  try { return await as(ua, fn); } finally { await db.exec("select set_config('request.jwt.claim.session_id','',false)"); }
}
async function anon(fn) {
  await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)");
  try { return await fn(); } finally { await db.exec('reset role'); }
}
const toggle = (key, value) => admin(() => rpc('decpro_admin_set_platform_setting', [key, value]));
const discover = (args = {}) => as(customer, async () => (await db.query(`select decpro_discover_catalog_providers(${Object.keys(args).map((key, i) => key + '=>$' + (i + 1)).join(',')}) as result`, Object.values(args))).rows[0].result);
const publicPage = (category = 'fotografos', region = 'assis-sp', page = 1) => anon(() => rpc('decpro_public_local_page', [category, region, page]));
async function newOrganization() {
  const user = randomUUID();
  await db.query('insert into auth.users(id,email) values($1,$2)', [user, user + '@example.test']);
  const org = await as(user, () => rpc('create_organization', ['Novo cadastro '+user, '52998224725', '18999999999', 'Endereço de teste']));
  await as(user, () => rpc('decpro_initialize_workspace_provider', ['photographer']));
  return { user, org };
}

test('A/G/H/P: settings default OFF, public/ordinary users denied mutation and raw records, challenged admin audited', async () => {
  assert.equal((await discover()).rows.some(p => p.is_demo), false);
  for (const actor of [customer, ub, ua]) await assert.rejects(as(actor, () => rpc('decpro_admin_set_platform_setting', ['show_demo_profiles', true])), /denied/i);
  for (const table of ['platform_settings', 'organization_access']) {
    await assert.rejects(as(customer, () => db.query('select * from ' + table)), /permission denied/);
    await assert.rejects(as(customer, () => db.query('update ' + table + ' set created_at=now()')), /permission denied|does not exist/);
    await assert.rejects(anon(() => db.query('select * from ' + table)), /permission denied/);
    assert.equal((await db.query('select relrowsecurity from pg_class where oid=$1::regclass', ['public.' + table])).rows[0].relrowsecurity, true);
  }
  await toggle('show_demo_profiles', true);
  const settings = await admin(() => rpc('decpro_admin_platform_settings')); assert.equal(settings.show_demo_profiles, true);
  const audit = (await db.query("select * from decpro_admin_activity where action='platform_setting_changed' order by created_at desc limit 1")).rows[0];
  assert.equal(audit.actor_id, ua); assert.deepEqual(audit.details, { key: 'show_demo_profiles', old: false, new: true });
  await assert.rejects(admin(() => rpc('decpro_admin_set_platform_setting', ['forged_flag', true])), /Invalid platform setting/);
});

test('B/C/D: exactly five distinct demos for each live category, future categories automatic, inactive excluded', async () => {
  const before = (await db.query('select count(*)::integer as n from provider_profiles')).rows[0].n;
  let demos = (await db.query('select decpro_demo_providers() as p')).rows.map(r => r.p);
  const categories = (await db.query('select id from provider_categories where active')).rows;
  assert.equal(demos.length, categories.length * 5);
  for (const c of categories) { const rows = demos.filter(p => p.category_id === c.id); assert.equal(rows.length, 5); assert.equal(new Set(rows.map(p => p.slug)).size, 5); }
  for (const p of demos) { assert.equal(p.is_demo, true); assert.equal(p.trust.verified, false); assert.equal(p.trust.review_count, 0); assert.equal(p.trust.rating, null); assert.equal(p.date_availability, 'unknown'); assert.ok(existsSync('public' + p.cover)); assert.ok(p.services.length); }
  await db.exec("insert into provider_categories(id,name,display_name,slug,active) values('future_demo','Nova especialidade','Nova especialidade','nova-especialidade',true)");
  assert.equal((await publicPage('nova-especialidade')).total, 5);
  await db.exec("update provider_categories set active=false where id='future_demo'");
  assert.equal(await publicPage('nova-especialidade'), null);
  assert.equal((await db.query('select count(*)::integer as n from provider_profiles')).rows[0].n, before);
});

test('E: real providers always first; combined total, preview and pagination have no omissions or duplicates', async () => {
  const profile = (await db.query("insert into provider_profiles(organization_id,professional_name,company_name,category_id,city,state,active,public_discovery,public_slug) values($1,'Z Real','Z Real','photographer','Assis','SP',true,true,'real-priority') returning id", [a])).rows[0].id;
  const page = await discover({ p_category: 'photographer', p_city: 'Assis', p_state: 'SP', p_sort: 'price' });
  assert.equal(page.total, 6); assert.equal(page.real_total, 1); assert.equal(page.rows[0].id, profile); assert.equal(page.rows.filter(p => p.is_demo).length, 5);
  const pub = await publicPage(); assert.equal(pub.total, 6); assert.equal(pub.rows[0].id, profile); assert.equal(pub.indexable, false);
  const preview = await as(customer, () => rpc('decpro_discover_catalog_preview', ['photographer', 'Assis', 'SP'])); assert.equal(preview.rows.length, 2); assert.equal(preview.rows[0].id, profile);
  const all = await discover(); const collected = [];
  for (let page = 1; collected.length < all.total; page++) collected.push(...(await discover({ p_page: page })).rows);
  assert.equal(collected.length, all.total); assert.equal(new Set(collected.map(p => p.id)).size, all.total);
  assert.equal(collected[0].id, profile);
  assert.equal((await db.query("select prosrc like '%real_total%' as guarded from pg_proc where pronamespace='decpro_private'::regnamespace and proname='enabled_original_decpro_discover_catalog_providers'")).rows[0].guarded, true);
});

test('filters preserve category/region and exclude fake availability, verification, ratings, prices and favorites', async () => {
  assert.equal((await publicPage('fotografos', 'candido-mota-sp')).rows.filter(p => p.is_demo).length, 5);
  assert.equal((await publicPage('fotografos', 'assis-pr')).total, 0);
  for (const args of [{ p_verified: true }, { p_rating: 1 }, { p_min: 1 }, { p_max: 500 }, { p_favorites: true }, { p_only_available: true, p_date: '2035-11-15' }]) assert.equal((await discover({ p_category: 'photographer', ...args })).rows.some(p => p.is_demo), false);
  assert.ok((await discover({ p_category: 'buffet' })).rows.every(p => p.category_id === 'buffet'));
  assert.equal((await discover({ p_search: 'fotografia', p_city: 'Assis', p_state: 'SP' })).rows.filter(p => p.is_demo).length, 5, 'free text uses the live catalog aliases just like real providers');
  const source = (await db.query("select prosrc from pg_proc where pronamespace='decpro_private'::regnamespace and proname='enabled_original_decpro_discover_catalog_providers'")).rows[0].prosrc;
  assert.match(source, /real_total/);
  const sum = async () => (await db.query("select coalesce(sum(result_sum),0)::integer as n from marketplace_search_daily where category_id='buffet' and city='palmital' and state='SP'")).rows[0].n;
  const before = await sum();
  assert.equal((await discover({ p_category: 'buffet', p_city: 'Palmital', p_state: 'SP' })).total, 5);
  assert.equal((await as(customer, () => rpc('decpro_discover_trusted_providers', ['buffet', 'Palmital', 'SP']))).total, 5);
  assert.equal(await sum(), before, 'neither current nor legacy search telemetry counts demonstration matches');
});

test('F: demos expose no real commercial action; forged identifiers fail real RPCs and persist no relationships', async () => {
  const p = (await publicPage()).rows.find(p => p.is_demo);
  const dto = await anon(() => rpc('decpro_public_profile', [p.slug])); assert.equal(dto.is_demo, true);
  const html = renderToStaticMarkup(React.createElement(categoryLoader()('src/components/growth/public-provider.tsx').PublicProfileView, { p: dto }));
  assert.match(html, /Perfil demonstrativo/); assert.match(html, /Este é um perfil demonstrativo/);
  assert.doesNotMatch(html, /<form|tel:|wa.me|cliente\/profissionais\/demo-/);
  const before = {};
  for (const table of ['conversations', 'client_favorites', 'client_contracts', 'contract_payments', 'provider_reviews', 'provider_partnerships']) before[table] = (await db.query('select count(*)::integer as n from ' + table)).rows[0].n;
  for (const [fn, args] of [['decpro_start_conversation', [p.id]], ['decpro_request_commercial_quote', [p.id, {}, randomUUID()]], ['decpro_create_contract', [p.id, 'Demo', 100, 'fixed', 0, '2035-11-15']], ['decpro_report_payment', [p.id, 100, '2035-11-15']], ['decpro_toggle_favorite', [p.id]], ['decpro_request_partnership', [randomUUID(), p.id]], ['decpro_save_provider_review', [p.id, 5]]]) await assert.rejects(as(customer, () => rpc(fn, args)), /uuid|denied/i);
  for (const table of Object.keys(before)) assert.equal((await db.query('select count(*)::integer as n from ' + table)).rows[0].n, before[table]);
  await toggle('show_demo_profiles', false);
  assert.equal((await publicPage()).rows.some(p => p.is_demo), false);
  assert.equal(await anon(() => rpc('decpro_public_profile', [p.slug])), null);
  assert.equal((await publicPage()).rows[0].slug, 'real-priority');
});

test('I/J/K: registration snapshots mode; manual registrations pending, draft private and subscription selection denied', async () => {
  const saas = await newOrganization(); assert.equal(await as(saas.user, () => rpc('decpro_registration_access')), 'saas');
  await as(saas.user, () => rpc('select_subscription_plan', ['monthly']));
  await toggle('manual_access_mode', true);
  const manual = await newOrganization(); assert.equal(await as(manual.user, () => rpc('decpro_registration_access')), 'manual');
  assert.equal((await db.query('select status from organizations where id=$1', [manual.org])).rows[0].status, 'pending');
  assert.equal(await as(manual.user, () => rpc('decpro_can_operate', [manual.org])), false);
  const provider = (await db.query('select active,public_discovery from provider_profiles where organization_id=$1', [manual.org])).rows[0]; assert.deepEqual(provider, { active: false, public_discovery: false });
  await assert.rejects(as(manual.user, () => rpc('select_subscription_plan', ['monthly'])), /Manual access/);
  await assert.rejects(as(manual.user, () => rpc('decpro_admin_set_workspace_access', [manual.org, 'active'])), /denied/i);
  const queue = await admin(() => rpc('decpro_admin_manual_registrations')); assert.ok(queue.rows.some(r => r.organization_id === manual.org && r.category_name));
  await toggle('manual_access_mode', false);
  assert.equal(await as(manual.user, () => rpc('decpro_registration_access')), 'manual');
  assert.equal(await as(saas.user, () => rpc('decpro_registration_access')), 'saas');
  const fresh = await newOrganization(); assert.equal(await as(fresh.user, () => rpc('decpro_registration_access')), 'saas');
});

test('L/M/N/O: admin grants manual access without payment, toggles preserve grants and paid subscriptions, block/release works', async () => {
  await toggle('manual_access_mode', true); const manual = await newOrganization();
  const subscription = (await db.query('select * from subscriptions where organization_id=$1', [manual.org])).rows[0];
  await db.query("insert into subscriptions(organization_id,plan,payment_status,approved_at) values($1,'annual','paid',now())", [a]);
  const paid = (await db.query('select * from subscriptions where organization_id=$1', [a])).rows[0];
  await admin(() => rpc('decpro_admin_set_workspace_access', [manual.org, 'active']));
  assert.equal(await as(manual.user, () => rpc('decpro_can_operate', [manual.org])), true);
  const access = (await db.query('select * from organization_access where organization_id=$1', [manual.org])).rows[0]; assert.equal(access.granted_by, ua); assert.ok(access.granted_at);
  await toggle('manual_access_mode', false); await toggle('manual_access_mode', true); await toggle('manual_access_mode', false);
  assert.equal(await as(manual.user, () => rpc('decpro_can_operate', [manual.org])), true);
  assert.deepEqual((await db.query('select * from subscriptions where organization_id=$1', [manual.org])).rows[0], subscription);
  assert.deepEqual((await db.query('select * from subscriptions where organization_id=$1', [a])).rows[0], paid);
  const history = (await db.query('select action from decpro_admin_activity where organization_id=$1', [manual.org])).rows.map(r => r.action);
  assert.ok(history.includes('manual_access_granted')); assert.equal(history.includes('payment_confirmed'), false);
  await admin(() => rpc('decpro_admin_set_workspace_access', [manual.org, 'blocked'])); assert.equal(await as(manual.user, () => rpc('decpro_can_operate', [manual.org])), false);
  await admin(() => rpc('decpro_admin_set_workspace_access', [manual.org, 'active'])); assert.equal(await as(manual.user, () => rpc('decpro_can_operate', [manual.org])), true);
});

test('manual waiting screen omits billing; direct plans and actions redirect, errors fail closed', async () => {
  const redirect = path => { throw Error('REDIRECT:' + path); };
  const workspace = { organization: { id: randomUUID(), name: 'Empresa', status: 'pending' }, user: { id: randomUUID() }, supabase: { rpc: async () => ({ data: 'manual' }) } };
  const load = categoryLoader({ '@/lib/auth': { requireWorkspacePage: async () => workspace, getWorkspace: async () => workspace, workspacePath: () => '/aguardando-liberacao' }, 'next/navigation': { redirect } });
  const html = renderToStaticMarkup(await load('src/app/aguardando-liberacao/page.tsx').default());
  assert.match(html, /Obrigado por se cadastrar no Romam!/); assert.match(html, /Por que analisamos cada fornecedor/); assert.match(html, /LGPD/); assert.doesNotMatch(html, /Escolher plano|WhatsApp|Pagamento confirmado/);
  await assert.rejects(load('src/lib/subscription.ts').requirePendingWorkspace(), /REDIRECT:\/aguardando-liberacao/);
  const { registrationAccess } = categoryLoader()('src/lib/registration-access.ts');
  await assert.rejects(registrationAccess({ rpc: async () => ({ data: null, error: { code: '42501' } }) }, a), /Não foi possível/);
});

test('actual signup action follows saved manual/SaaS mode, never a browser flag or a later toggle', async () => {
  for (const manual of [false, true]) {
    await toggle('manual_access_mode', manual);
    const id = randomUUID(), email = id + '@example.test'; let actor;
    const supabase = {
      auth: {
        signOut: async () => ({ error: null }),
        signUp: async input => { await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)', [id, email, input.options.data]); actor = id; return { data: { user: { id, email }, session: { user: { id, email } } } }; },
        getUser: async () => ({ data: { user: { id, email } } }),
      },
      rpc: async (name, args = {}) => {
        const query = () => db.query(`select public.${name}(${Object.keys(args).map((key, i) => key + '=>$' + (i + 1)).join(',')}) as result`, Object.values(args));
        try { return { data: (await (actor ? as(actor, query) : anon(query))).rows[0].result }; } catch (error) { return { error }; }
      },
    };
    const load = categoryLoader({ 'next/headers': { cookies: async () => ({ delete() {} }) }, 'next/navigation': { redirect: path => { throw Error('REDIRECT:' + path); } }, '@/lib/supabase/server': { createClient: async () => supabase }, '@/lib/admin': { ADMIN_COOKIE: 'test' }, '@/lib/auth': {} });
    const form = new FormData();
    Object.entries({ full_name: 'Pessoa de Teste', email, password: 'test-password', confirm_password: 'test-password', name: 'Empresa de Teste '+id, document_number: '52998224725', phone: '18999999999', office_address: 'Endereço de teste', category_id: 'photographer', manual_access_mode: String(!manual), legal_accept: 'on' }).forEach(([key, value]) => form.set(key, value));
    await assert.rejects(load('src/app/auth/actions.ts').signup({}, form), /REDIRECT:\/aguardando-liberacao$/ /* paid plans are off during the beta (PLANS_ENABLED) */);
    assert.equal(await as(id, () => rpc('decpro_registration_access')), manual ? 'manual' : 'saas');
    const workspace = (await db.query('select o.status from organizations o join organization_members m on m.organization_id=o.id where m.user_id=$1', [id])).rows[0];
    assert.equal(workspace.status, 'pending');
  }
  await toggle('manual_access_mode', false);
});

test('platform action verifies admin server-side, requires confirmation and invalidates all affected layouts', async () => {
  const calls = [], paths = [];
  const load = categoryLoader({ '@/lib/admin': { requireAdmin: async () => ({ supabase: { rpc: async (name, args) => { calls.push({ name, args }); return {}; } } }) }, 'next/cache': { revalidatePath: (...args) => paths.push(args) } });
  const { setPlatformSetting } = load('src/app/daniel/olimbo@@/decpro22/platform-actions.ts');
  const form = new FormData(); form.set('key', 'manual_access_mode'); form.set('enabled', 'true');
  assert.ok((await setPlatformSetting({}, form)).error); assert.equal(calls.length, 0);
  form.set('confirm', 'yes'); assert.ok((await setPlatformSetting({}, form)).success); assert.equal(calls[0].args.p_enabled, true); assert.deepEqual(paths, [['/', 'layout']]);
  const denied = categoryLoader({ '@/lib/admin': { requireAdmin: async () => { throw Error('Denied'); } } })('src/app/daniel/olimbo@@/decpro22/platform-actions.ts');
  await assert.rejects(denied.setPlatformSetting({}, form), /Denied/);
  assert.match(readFileSync('src/lib/portal-navigation.ts', 'utf8'), /configuracoes/);
});

test('migration can be reapplied locally without recursive wrappers, flag resets or changes to account/subscription rows', async () => {
  const tables = ['auth.users', 'organizations', 'provider_profiles', 'subscriptions', 'organization_access'];
  const snapshot = async () => Promise.all(tables.map(async table => (await db.query('select to_jsonb(t) as row from ' + table + ' t order by to_jsonb(t)::text')).rows));
  await toggle('show_demo_profiles', true); const before = await snapshot();
  await db.exec(readFileSync('supabase/migrations/202610160001_decpro_platform_controls_hotfix.sql', 'utf8'));
  assert.deepEqual(await snapshot(), before);
  assert.equal((await admin(() => rpc('decpro_admin_platform_settings'))).show_demo_profiles, true);
  assert.equal((await publicPage()).rows.filter(p => p.is_demo).length, 5);
  assert.equal((await discover({ p_category: 'photographer' })).rows[0].is_demo, undefined);
  for (const helper of ['decpro_demo_providers', 'decpro_real_public_profile', 'decpro_real_public_local_page', 'decpro_rank_real_catalog_providers']) assert.equal((await db.query("select has_function_privilege('authenticated',oid,'execute') as allowed from pg_proc where proname=$1", [helper])).rows[0].allowed, false);
});
