import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fixture, ub } from './macrophase-fixture.mjs';
import { categoryLoader } from '../scripts/category-preview.mjs';

const owner = '40000000-0000-4000-8000-000000000015';
let db, rpc, as, org, profile, buffet;
const data = (category = 'photographer') => ({ professional_name: 'João Fotografia', company_name: 'João Fotografia', category_id: category, city: 'Assis', state: 'SP', active: true, phone: '18999999999', whatsapp: '18988888888', event_types: [], areas: [{ city: 'Ca\u0302ndido Mota', state: 'SP' }] });
async function anonymous(fn) {
  await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)");
  try { return await fn(); } finally { await db.exec('reset role'); }
}
const publicSearch = (category = 'fotografos', region = 'assis-sp') => anonymous(() => rpc('decpro_public_local_page', [category, region]));
before(async () => { ({ db, rpc, as } = await fixture()); });
after(() => db?.close());

test('A: actual signup action validates live Fotografia, creates workspace and persists the category on exactly one private draft', async () => {
  let actor = null;
  const supabase = {
    auth: {
      signOut: async () => { actor = null; return { error: null }; },
      signUp: async input => {
        await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)', [owner, input.email, input.options.data]);
        actor = owner; const user = { id: owner, email: input.email };
        return { data: { user, session: { user } }, error: null };
      },
      getUser: async () => ({ data: { user: actor ? { id: actor, email: 'signup@example.test' } : null } }),
    },
    rpc: async (name, args = {}) => {
      const call = () => db.query(`select public.${name}(${Object.keys(args).map((key, i) => key + '=>$' + (i + 1)).join(',')}) as result`, Object.values(args));
      try { const response = await (actor ? as(actor, call) : anonymous(call)); return { data: response.rows[0].result, error: null }; }
      catch (error) { return { data: null, error: { message: error.message, code: error.code } }; }
    },
  };
  const actions = categoryLoader({
    'next/headers': { cookies: async () => ({ delete() {} }) },
    'next/navigation': { redirect: path => { throw Error('REDIRECT:' + path); } },
    '@/lib/supabase/server': { createClient: async () => supabase },
    '@/lib/admin': { ADMIN_COOKIE: 'fixture' }, '@/lib/auth': {},
  })('src/app/auth/actions.ts');
  const form = new FormData();
  Object.entries({ full_name: 'João Fotografia', email: 'signup@example.test', password: 'example-password', confirm_password: 'example-password', name: 'João Fotografia', document_number: '52998224725', phone: '18999999999', office_address: 'Endereço apenas para teste', category_id: 'photographer', legal_accept: 'on' }).forEach(([key, value]) => form.set(key, value));
  await assert.rejects(async () => { const response = await actions.signup({}, form); throw Error(JSON.stringify(response)); }, /REDIRECT:\/aguardando-liberacao/);
  const saved = (await db.query('select p.*,o.status from provider_profiles p join organizations o on o.id=p.organization_id join organization_members m on m.organization_id=o.id where m.user_id=$1', [owner])).rows;
  assert.equal(saved.length, 1); profile = saved[0].id; org = saved[0].organization_id;
  assert.equal(saved[0].category_id, 'photographer'); assert.equal(saved[0].active, false); assert.equal(saved[0].public_discovery, false); assert.equal(saved[0].city, null); assert.equal(saved[0].status, 'pending');
  const categories = (await db.query('select id,name,active from provider_categories where active')).rows;
  const editor = renderToStaticMarkup(React.createElement(categoryLoader()('src/components/marketplace/profile-fields.tsx').ProfileFields, { provider: saved[0], categories, areas: [] }));
  assert.match(editor, /value="photographer" selected=""/); assert.match(editor, /Rascunho privado/); assert.match(editor, /cidade base/);
  assert.equal(await as(owner, () => rpc('decpro_initialize_workspace_provider', ['photographer'])), profile);
  await assert.rejects(as(owner, () => rpc('decpro_initialize_workspace_provider', ['buffet'])), /perfil existente/);
  assert.equal((await publicSearch()).total, 0);
  await assert.rejects(as(owner, () => rpc('decpro_save_publish_provider', [data(), org, profile, true])), /access denied|Foreign provider/i);
});

test('B: active organization + explicit atomic publication is immediately discoverable anonymously', async () => {
  await db.query("update organizations set status='active' where id=$1", [org]);
  assert.equal(await as(owner, () => rpc('decpro_save_publish_provider', [data(), org, profile, true])), profile);
  const saved = (await db.query('select active,public_discovery,public_slug,category_id from provider_profiles where id=$1', [profile])).rows[0];
  assert.equal(saved.active, true); assert.equal(saved.public_discovery, true); assert.equal(saved.category_id, 'photographer'); assert.match(saved.public_slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  const page = await publicSearch(); assert.equal(page.total, 1); assert.equal(page.rows[0].slug, saved.public_slug);
  const direct = await anonymous(() => rpc('decpro_public_profile', [saved.public_slug])); assert.equal(direct.company, 'João Fotografia');
  const catalog = await anonymous(() => rpc('decpro_public_category_page', [1]));
  assert.equal(categoryLoader()('src/components/landing/catalog.ts').findLandingCategories('fotografia', catalog.rows)[0].id, 'photographer');
});

test('C/D: draft, hidden, marketplace-only, blocked organization and inactive category are excluded without deleting records', async () => {
  await as(owner, () => rpc('decpro_save_publish_provider', [{ ...data(), active: false }, org, profile, false]));
  assert.equal((await publicSearch()).total, 0);
  await as(owner, () => rpc('decpro_save_publish_provider', [data(), org, profile, true]));
  await as(owner, () => rpc('decpro_set_public_provider', [profile, null, false, false, false]));
  await as(owner, () => rpc('decpro_save_publish_provider', [data(), org, profile, false]));
  assert.equal((await publicSearch()).total, 0, 'ordinary save cannot silently opt in');
  await as(owner, () => rpc('decpro_save_publish_provider', [data(), org, profile, true]));
  await db.query("update organizations set status='blocked' where id=$1", [org]); assert.equal((await publicSearch()).total, 0);
  await db.query("update organizations set status='active' where id=$1", [org]);
  await db.exec("update provider_categories set active=false where id='photographer'"); assert.equal(await publicSearch(), null);
  await db.exec("update provider_categories set active=true where id='photographer'"); assert.equal((await publicSearch()).total, 1);
});

test('E/H: Buffet publication appears only in compatible categories using the same public source', async () => {
  buffet = (await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state) values($1,'buffet','Equipe Buffet','Buffet do Teste','Assis','SP') returning id", [ub])).rows[0].id;
  await as(ub, () => rpc('decpro_save_publish_provider', [{ ...data('buffet'), professional_name: 'Equipe Buffet', company_name: 'Buffet do Teste' }, null, buffet, true]));
  const category = (await db.query("select slug from provider_categories where id='buffet'")).rows[0];
  const page = await publicSearch(category.slug); assert.equal(page.total, 1); assert.equal(page.rows[0].company, 'Buffet do Teste');
  assert.equal((await publicSearch()).rows.some(p => p.company === 'Buffet do Teste'), false);
});

test('F: a newly created active category is available in registration, landing search and public results without source changes', async () => {
  await db.exec("insert into provider_categories(id,name,display_name,slug,aliases,active) values('future_skill','Especialidade futura','Especialidade futura','especialidade-futura',array['serviço futuro'],true)");
  const { loadPublicCategories } = categoryLoader()('src/lib/marketplace/categories.ts');
  const categories = await loadPublicCategories({ rpc: async (_name, args) => ({ data: await anonymous(() => rpc('decpro_public_category_page', [args.p_page])), error: null }) });
  const load = categoryLoader(), category = categories.find(c => c.id === 'future_skill'); assert.ok(category);
  const html = renderToStaticMarkup(React.createElement(load('src/components/professional-category-field.tsx').ProfessionalCategoryField, { categories })); assert.match(html, /value="future_skill"/);
  assert.equal(load('src/components/landing/catalog.ts').findLandingCategories('serviço futuro', categories)[0].id, category.id);
  await as(ub, () => rpc('decpro_save_publish_provider', [{...data('future_skill'),company_name:'Buffet do Teste'}, null, buffet, true]));
  assert.equal((await publicSearch(category.slug)).total, 1); assert.equal((await publicSearch(category.seo_slug)).total, 1);
  assert.equal((await publicSearch('serviço futuro')).total, 1);
});

test('G: both base and service areas match accents, Unicode and UF while different regions remain excluded', async () => {
  assert.equal((await publicSearch('fotografos', 'candido-mota-sp')).total, 1);
  assert.equal((await publicSearch('fotografos', 'assis-sp')).total, 1);
  assert.equal((await publicSearch('fotografos', 'assis-pr')).total, 0);
  assert.equal((await publicSearch('fotografos', 'palmital-sp')).total, 0);
  assert.equal(await rpc('decpro_region_slug', ['  Ca\u0302ndido   Mota ', ' sp ']), 'candido-mota-sp');
});

test('I: another professional cannot edit, publish or reassign the foreign profile', async () => {
  for (const fn of [() => rpc('decpro_save_publish_provider', [data(), org, profile, true]), () => rpc('decpro_set_public_provider', [profile, 'stolen-profile', true, true, true])]) await assert.rejects(as(ub, fn), /denied|foreign/i);
  assert.equal((await publicSearch()).total, 1);
});

test('J/K: anonymous catalog RPC exposes only metadata; raw tables, internal helpers and private DTO fields stay inaccessible', async () => {
  for (const table of ['provider_profiles', 'provider_categories', 'provider_service_areas']) await assert.rejects(anonymous(() => db.query('select * from public.' + table)), /permission denied/);
  await assert.rejects(anonymous(() => rpc('decpro_provider_publication_missing', [profile])), /permission denied/);
  const publicPage = await publicSearch(), dto = publicPage.rows[0];
  assert.equal(dto.phone, null); assert.equal(dto.whatsapp, null);
  for (const key of ['organization_id','owner_user_id','email','document_number','commercial_email','office_address','public_discovery','daily_capacity','schedule_enabled']) assert.equal(Object.hasOwn(dto, key), false, key);
  const catalog = await anonymous(() => rpc('decpro_public_category_page', [1]));
  for (const row of catalog.rows) assert.deepEqual(Object.keys(row).sort(), ['active','aliases','description','display_name','icon','id','is_featured','name','seo_slug','slug','sort_order'].sort());
});

test('publication failure rolls back all profile/area changes and privacy flags are preserved by publication', async () => {
  const before = (await db.query('select professional_name,city,active,public_discovery from provider_profiles where id=$1', [profile])).rows[0];
  await assert.rejects(as(owner, () => rpc('decpro_save_publish_provider', [{ ...data(), city: '', professional_name: 'Tentativa não salva' }, org, profile, true])), /complete: cidade base/);
  assert.deepEqual((await db.query('select professional_name,city,active,public_discovery from provider_profiles where id=$1', [profile])).rows[0], before);
  const dto = (await publicSearch()).rows[0]; assert.equal(dto.phone, null); assert.equal(dto.whatsapp, null);
  await as(owner, () => rpc('decpro_set_public_provider', [profile, null, true, true, false]));
  await as(owner, () => rpc('decpro_save_publish_provider', [data(), org, profile, true]));
  const withPhone = (await publicSearch()).rows[0]; assert.equal(withPhone.phone, '18999999999'); assert.equal(withPhone.whatsapp, null);
});

test('L: production imports cannot load fixtures or a migration snapshot as provider/catalog fallback', () => {
  function files(dir) { return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(dir + '/' + e.name) : /\.(tsx?|json)$/.test(e.name) ? [dir + '/' + e.name] : []); }
  for (const path of files('src')) {
    const source = readFileSync(path, 'utf8');
    assert.doesNotMatch(source, /(?:from\s*|import\s*\(|require\s*\()["'][^"']*(?:audit-fixture|snapshot-landing-catalog|\/tests\/|\/scripts\/)/, path);
    assert.doesNotMatch(source, /import .*catalog-snapshot\.json/, path);
  }
  const scripts = JSON.parse(readFileSync('package.json')).scripts;
  assert.equal(scripts.start, 'next start'); assert.doesNotMatch(scripts.build, /fixture|adapter|audit/);
});

test('public category loading paginates every live category and rejects transport failure without a fallback', async () => {
  const { loadPublicCategories } = categoryLoader()('src/lib/marketplace/categories.ts');
  const calls = [], rows = Array.from({ length: 405 }, (_, n) => ({ id: 'category_' + n }));
  const found = await loadPublicCategories({ rpc: async (name, args) => { calls.push(args.p_page); assert.equal(name, 'decpro_public_category_page'); return { data: { rows: rows.slice((args.p_page - 1) * 200, args.p_page * 200), total: rows.length }, error: null }; } });
  assert.equal(found.length, 405); assert.deepEqual(calls, [1, 2, 3]);
  await assert.rejects(loadPublicCategories({ rpc: async () => ({ data: null, error: { code: '42501' } }) }), /carregar/);
});

test('blocked independent owners cannot be publicly discovered or republish through RPC', async () => {
  await db.exec('alter table auth.users add column banned_until timestamptz');
  await db.query("update auth.users set banned_until=now()+interval '1 day' where id=$1", [ub]);
  try {
    assert.equal((await publicSearch('especialidade-futura')).total, 0);
    await assert.rejects(as(ub, () => rpc('decpro_save_publish_provider', [data('future_skill'), null, buffet, true])), /denied|conta profissional autorizada/);
  } finally { await db.query('update auth.users set banned_until=null where id=$1', [ub]); }
  assert.equal((await publicSearch('especialidade-futura')).total, 1);
});

test('missing, inactive or invented registration category never changes the previous Auth session or creates an account', async () => {
  for (const category of ['', 'inactive_category', 'invented_category']) {
    const mutations = [], reads = [];
    const supabase = { rpc: async name => { reads.push(name); return { data: { rows: [], total: 0 }, error: null }; }, auth: { signOut: async () => mutations.push('signout'), signUp: async () => mutations.push('signup') } };
    const actions = categoryLoader({
      'next/headers': { cookies: async () => ({ delete: () => mutations.push('cookie') }) },
      '@/lib/supabase/server': { createClient: async () => supabase }, '@/lib/admin': {}, '@/lib/auth': {},
    })('src/app/auth/actions.ts');
    const form = new FormData();
    Object.entries({ full_name: 'Pessoa do Teste', email: 'test@example.test', password: 'example-password', confirm_password: 'example-password', name: 'Empresa do Teste', document_number: '52998224725', phone: '11999999999', office_address: 'Endereço de teste', category_id: category, legal_accept: 'on' }).forEach(([key, value]) => form.set(key, value));
    assert.ok((await actions.signup({}, form)).error); assert.deepEqual(mutations, []);
    assert.deepEqual(reads, category ? ['decpro_public_category_page'] : []);
  }
});
