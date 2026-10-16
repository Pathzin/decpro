import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fixture, a, b, ua, ub, customer } from './macrophase-fixture.mjs';
import { categoryLoader } from '../scripts/category-preview.mjs';

let db, as, rpc, provider, actions;
const invalidations = [], stored = new Map();
const load = categoryLoader();
const profile = { professional_name: 'Mariana Silva', company_name: 'Fotografia Publicada', category_id: 'photographer', city: 'Cândido Mota', state: 'SP', starting_price: '2.500,00', availability: 'available', areas: JSON.stringify([{ city: 'Palmital', state: 'SP' }]) };
function form(active = true) {
  const data = new FormData();
  for (const [key, value] of Object.entries(profile)) data.set(key, value);
  if (provider) data.set('provider_id', provider);
  if (active) data.set('active', 'on');
  return data;
}
const discover = (city = 'Candido Mota', category = 'photographer', budget = false, available = false) =>
  as(customer, () => rpc('decpro_discover_catalog_providers', [category, city, 'SP', '', budget, null, null, '', null, available]));

before(async () => {
  ({ db, as, rpc } = await fixture());
  await db.query("update client_profiles set city='Cândido Mota',event_date='2035-11-15',budget=1000 where user_id=$1", [customer]);
  const context = { organization: { id: a }, supabase: { storage: { from: () => ({
    async upload(path, bytes) {
      await db.query("insert into storage.objects(bucket_id,name) values('decpro-providers',$1)", [path]);
      stored.set(path, bytes); return { error: null };
    },
    async remove(paths) { for (const path of paths) { stored.delete(path); await db.query('delete from storage.objects where name=$1', [path]); } return { error: null }; },
  }) } } };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync('src/app/provider-actions.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, File, FormData, Uint8Array,
    require(name) {
      return {
        '@/lib/marketplace/service-areas': load('src/lib/marketplace/service-areas.ts'),
        '@/lib/registration-fields': load('src/lib/registration-fields.ts'),
        '@/lib/marketplace/profile-options': { PROFILE_UPLOAD_BYTES: 5 * 1024 * 1024 },
        '@/lib/marketplace/provider-access': { providerIdentity: async () => context },
        '@/lib/admin': { requireAdmin: async () => { throw Error('Admin denied'); } },
        '@/lib/marketplace/data': { rpc: (_s, name, args) => rpc(name, Object.values(args)) },
        '@/lib/workspace/images': load('src/lib/workspace/images.ts'),
        'node:crypto': { randomUUID }, 'next/cache': { revalidatePath: (...args) => invalidations.push(args) },
        'next/navigation': { redirect() { throw Error('Unexpected redirect'); } },
      }[name] || {};
    },
  });
  actions = exports;
});
after(() => db?.close());

test('actual save/upload actions publish exactly one organization profile, readable by a different client identity', async () => {
  const draft = await as(ua, () => rpc('decpro_ensure_workspace_provider', [a]));
  provider = draft;
  assert.equal((await discover()).total, 0);
  const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#bc9155' } }).png().toBuffer();
  for (const kind of ['avatar', 'portfolio']) {
    const data = new FormData(); data.set('provider_id', provider); data.set('kind', kind); data.set('image', new File([png], kind + '.png', { type: 'image/png' }));
    const result = await as(ua, () => actions.uploadProviderImage({}, data)); assert.ok(result.success, result.error);
  }
  const result = await as(ua, () => actions.saveProvider({}, form())); assert.ok(result.success, result.error);
  const saved = (await db.query('select * from provider_profiles where id=$1', [provider])).rows[0];
  assert.equal(saved.active, true); assert.equal(saved.organization_id, a); assert.equal(saved.category_id, 'photographer');
  assert.equal((await db.query('select count(*)::integer as n from provider_profiles where organization_id=$1', [a])).rows[0].n, 1);
  assert.ok(stored.has(saved.avatar_path));
  const found = await discover(); assert.equal(found.total, 1); assert.equal(found.rows[0].id, provider);
  assert.equal(found.rows[0].date_availability, 'unknown'); assert.equal(found.rows[0].trust.verified, false);
  assert.equal(found.rows[0].avatar_path, saved.avatar_path);
  const publicPhotos = await as(customer, () => db.query("select name from storage.objects where bucket_id='decpro-providers'"));
  assert.equal(publicPhotos.rows.length, 4);
  assert.equal((await as(customer, () => db.query('select id from provider_portfolio where provider_id=$1', [provider]))).rows.length, 1);
});

test('catalog and preview RPC defaults include a published profile without schedule verification or an affordable price', async () => {
  for (const name of ['decpro_discover_catalog_providers', 'decpro_discover_catalog_preview', 'decpro_discover_trusted_providers']) {
    const found = await as(customer, () => rpc(name, ['photographer', 'Candido Mota', 'SP']));
    assert.equal(found.total, 1, name); assert.equal(found.rows.length, 1, name);
  }
  assert.equal((await discover('Candido Mota', 'photographer', true)).total, 0, 'explicit budget still filters');
  assert.equal((await discover('Candido Mota', 'photographer', false, true)).total, 0, 'explicit confirmed date still filters');
  assert.equal((await discover('Candido Mota', 'filmmaker')).total, 0);
});

test('base and service-area regions match accents, Unicode normalization, spaces and UF without accepting different regions', async () => {
  for (const city of ['Cândido Mota', 'candido mota', '  CÂNDIDO   MOTA  ', 'Ca\u0302ndido Mota', 'Palmital']) {
    assert.equal((await discover(city)).total, 1, city);
  }
  assert.equal((await discover('Assis')).total, 0);
  assert.equal((await as(customer, () => rpc('decpro_discover_catalog_providers', ['photographer', 'Candido Mota', 'PR']))).total, 0);
  const recommendations = await as(ub, () => rpc('decpro_event_trusted_recommendations', [b, 'photographer', 'Candido Mota', 'SP']));
  assert.equal(recommendations.total, 1); assert.equal(recommendations.rows[0].id, provider);
});

test('visibility OFF removes all public reads; ON persists through fresh request identities', async () => {
  assert.ok((await as(ua, () => actions.saveProvider({}, form(false)))).success);
  assert.equal((await discover()).total, 0);
  assert.equal(await as(customer, () => rpc('decpro_visible_provider', [provider])), false);
  assert.equal((await as(customer, () => db.query('select id from provider_profiles where id=$1', [provider]))).rows.length, 0);
  assert.equal((await as(customer, () => db.query("select name from storage.objects where bucket_id='decpro-providers'"))).rows.length, 0);
  assert.ok((await as(ua, () => actions.saveProvider({}, form()))).success);
  for (let i = 0; i < 3; i++) assert.equal((await discover()).total, 1);
});

test('central eligibility rejects inactive categories/organizations while preserving RLS and private contact permissions', async () => {
  await db.exec("update provider_categories set active=false where id='photographer'");
  assert.equal(await as(customer, () => rpc('decpro_visible_provider', [provider])), false);
  assert.equal((await discover()).total, 0);
  assert.equal((await as(customer, () => db.query('select id from provider_profiles where id=$1', [provider]))).rows.length, 0);
  await db.exec("update provider_categories set active=true where id='photographer'");
  await db.query("update organizations set status='blocked' where id=$1", [a]);
  assert.equal((await discover()).total, 0);
  await db.query("update organizations set status='active' where id=$1", [a]);
  assert.equal((await discover()).total, 1);
  await as(customer, () => assert.rejects(db.query('select commercial_email,public_address,phone from provider_profiles where id=$1', [provider]), /permission denied/i));
  await as(ub, () => assert.rejects(rpc('decpro_save_provider', [{ ...profile, active: true, areas: [] }, a, provider]), /denied|access|foreign/i));
});

test('save and image mutations revalidate every public/client consumer, including removal', async () => {
  const image = (await db.query('select id from provider_portfolio where provider_id=$1', [provider])).rows[0].id;
  invalidations.length = 0;
  const data = new FormData(); data.set('image_id', image); data.set('confirm', 'yes');
  assert.ok((await as(ua, () => actions.removeProviderImage({}, data))).success);
  assert.ok(invalidations.some(([path, kind]) => path === '/cliente' && kind === 'layout'));
  assert.ok(invalidations.some(([path]) => path === '/p/[slug]'));
  assert.ok(invalidations.some(([path]) => path === '/[category]/[region]'));
  assert.equal((await as(customer, () => db.query('select id from provider_portfolio where provider_id=$1', [provider]))).rows.length, 0);
  assert.equal(stored.size, 2);
});

test('one shared frontend filter parser makes exclusions opt-in and lets users clear their saved region', async () => {
  const calls = [], profile = { city: 'Cândido Mota', state: 'SP', event_date: '2035-11-15' };
  const query = { select() { return this; }, eq() { return this; }, single: async () => ({ data: profile, error: null }) };
  const supabase = { from: () => query, rpc: async (name, args) => { calls.push({ name, args }); return { data: { total: 1, rows: [{ id: provider }] }, error: null }; } };
  const actual = categoryLoader({ '@/lib/auth': { requireIdentity: async () => ({ user: { id: customer }, supabase }) }, './account': { accountType: async () => 'client' } })('src/lib/marketplace/data.ts');
  await actual.discover({}, 'photographer');
  assert.equal(calls[0].args.p_only_available, false); assert.equal(calls[0].args.p_budget, false);
  assert.equal(calls[0].args.p_verified, false); assert.equal(calls[0].args.p_rating, null);
  await actual.discoverPreview({ city: '', state: '', budget: 'on', available: 'on' });
  assert.equal(calls[1].args.p_city, ''); assert.equal(calls[1].args.p_state, '');
  assert.equal(calls[1].args.p_budget, true); assert.equal(calls[1].args.p_only_available, true);
  const { ProviderFilters } = categoryLoader()('src/components/marketplace/provider-filters.tsx');
  const html = renderToStaticMarkup(React.createElement(ProviderFilters, { search: {}, city: profile.city, state: 'SP', eventDate: profile.event_date }));
  assert.match(html, /name="available" value="off"/); assert.match(html, /name="budget" value="off"/);
});

test('preview full-list links preserve explicitly cleared city and UF instead of restoring profile defaults', async () => {
  const workspace = { supabase: {}, profile: { city: 'Assis', state: 'SP', event_date: null } };
  const { RankedProviderPreview } = categoryLoader({ '@/lib/marketplace/data': {
    discoverPreview: async () => ({ total: 0, rows: [], workspace }), images: async () => new Map(),
    text: (search, key) => search[key] || '',
  } })('src/components/marketplace/providers.tsx');
  const html = renderToStaticMarkup(await RankedProviderPreview({ search: { city: '', state: '' }, title: 'Profissionais', path: '/cliente/explorar' }));
  assert.match(html, /tab=profissionais&amp;city=&amp;state=/);
  assert.doesNotMatch(html, /city=Assis/);
});

test('new additive registration migration preserves existing rows, ACLs and all booking/ranking rules', async () => {
  const local = await fixture({through:'202610140003_decpro_marketplace_publication.sql'});
  try {
    const names="('decpro_assert_provider_capacity','decpro_provider_occupied','decpro_provider_availability_internal','decpro_rank_catalog_providers','decpro_visible_provider','decpro_set_public_provider')";
    const before=(await local.db.query('select oid,proname,prosrc,proacl from pg_proc where proname in '+names+' order by oid')).rows;
    const rows=(await local.db.query('select * from provider_profiles order by id')).rows;
    await local.db.exec(readFileSync('supabase/migrations/202610150001_decpro_registration_publication.sql','utf8'));
    assert.deepEqual((await local.db.query('select * from provider_profiles order by id')).rows,rows);
    const after=(await local.db.query('select oid,proname,prosrc,proacl from pg_proc where proname in '+names+' order by oid')).rows;
    assert.deepEqual(after.map(({oid,proacl})=>({oid,proacl})),before.map(({oid,proacl})=>({oid,proacl})));
    assert.deepEqual(after.filter(r=>!['decpro_visible_provider','decpro_set_public_provider'].includes(r.proname)),before.filter(r=>!['decpro_visible_provider','decpro_set_public_provider'].includes(r.proname)));
    assert.equal((await discover()).total,1);
  } finally {await local.db.close();}
});
