import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest } from 'next/server.js';
import { fixture, ub, b } from './macrophase-fixture.mjs';
import { categoryLoader } from '../scripts/category-preview.mjs';
import { renderToStaticMarkup } from 'react-dom/server';
const native = createRequire(import.meta.url);
function load(file, deps = {}, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, Request, Response, Headers, URL, URLSearchParams, TextDecoder, Buffer, crypto: globalThis.crypto, process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'fixture-publishable' } }, ...globals, require(name) { if (name === 'server-only') return {}; return name in deps ? deps[name] : native(name); } });
  return exports;
}
let db, rpc, ids = [];
async function anon(fn) { await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)"); try { return await fn(); } finally { await db.exec('reset role'); } }
before(async () => {
  ({ db, rpc } = await fixture());
  for (let i = 0; i < 18; i++) ids.push((await db.query(`insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,description,city,state,active,public_discovery,public_slug,starting_price,created_at,phone,whatsapp)
    values($1,'photographer',$2,$2,'Fotografia de casamento e retratos','Assis','SP',true,true,$3,$4,'2026-01-01'::timestamptz+make_interval(days=>$5),'11999999999','11999999999') returning id`, [ub, 'V2 Empresa ' + String(i).padStart(2, '0'), 'v2-empresa-' + i, i ? (18 - i) * 100 : null, i])).rows[0].id);
  await db.query("insert into provider_service_areas(provider_id,city,state) values($1,'Cândido Mota','SP'),($1,'Assis','SP')", [ids[0]]);
});
after(() => db?.close());
const discover = (q = 'V2', category = 'photographer', city = '', state = '', page = 1, sort = 'name') => anon(() => rpc('decpro_public_discovery', [q, category, city, state, page, sort]));

test('public search supports service/category metadata, every term and accent-insensitive names', async () => {
  assert.equal((await discover('fotografia casamento')).total, 18);
  assert.equal((await discover('FOTÓGRAFOS')).total, 18);
  assert.equal((await discover('  v2   EMPRESA  03 ')).rows[0].id, ids[3]);
  assert.equal((await discover('fotografia inexistente')).total, 0);
});
test('all public filters combine across base/service regions without duplicate providers or OR bypass', async () => {
  assert.equal((await discover('V2', 'photographer', 'Candido Mota', 'sp')).total, 1);
  assert.equal((await discover('V2', 'photographer', 'Assis', 'SP')).total, 18);
  assert.equal((await discover('V2', 'decorator', 'Candido Mota', 'SP')).total, 0);
  assert.equal((await discover('inexistente', '', 'Candido Mota', 'SP')).total, 0);
  assert.equal((await discover('V2', '', 'Candido Mota', 'RJ')).total, 0);
});
test('global ordering precedes pagination; missing prices come last and pages never repeat rows', async () => {
  const first = await discover('V2', 'photographer', '', '', 1, 'price_asc');
  const second = await discover('V2', 'photographer', '', '', 2, 'price_asc');
  assert.equal(first.total, 18); assert.equal(first.rows.length, 12); assert.equal(second.rows.length, 6);
  assert.deepEqual(first.rows.map(p => p.id), ids.slice(6).reverse());
  assert.deepEqual(second.rows.map(p => p.id), [...ids.slice(1, 6).reverse(), ids[0]]);
  assert.equal(new Set([...first.rows, ...second.rows].map(p => p.id)).size, 18);
  for (const sort of ['name_desc', 'newest']) assert.deepEqual((await discover('V2', 'photographer', '', '', 1, sort)).rows.map(p => p.id), ids.slice(6).reverse());
  assert.equal((await discover('V2', 'photographer', '', '', 2, 'price_desc')).rows.at(-1).id, ids[0]);
  assert.deepEqual((await discover()).rows.map(p => p.id), ids.slice(0, 12));
});
test('publication ON/OFF and active category remain authoritative for both new and legacy entry points', async () => {
  for (const column of ['active', 'public_discovery']) {
    await db.query(`update provider_profiles set ${column}=false where id=$1`, [ids[0]]);
    assert.equal((await discover()).total, 17);
    assert.equal((await anon(() => rpc('decpro_public_search', ['V2', 'photographer']))).total, 17);
    await db.query(`update provider_profiles set ${column}=true where id=$1`, [ids[0]]);
  }
  await db.exec("update provider_categories set active=false where id='photographer'");
  assert.equal((await discover()).total, 0);
  await db.exec("update provider_categories set active=true where id='photographer'");
});
test('blocked organization, closed owner and private contacts cannot leak through search', async () => {
  const p = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'photographer','V2 Tenant','V2 Tenant','Assis','SP',true,true) returning id", [b])).rows[0].id;
  await db.query("update organizations set status='blocked' where id=$1", [b]);
  assert.ok(!(await discover()).rows.some(row => row.id === p));
  await db.query("update organizations set status='active' where id=$1", [b]);
  const dto = (await discover('V2 Empresa 00')).rows[0];
  assert.equal(dto.phone, null); assert.equal(dto.whatsapp, null);
  for (const key of ['owner_user_id', 'organization_id', 'office_address', 'document_number', 'email', 'commercial_email', 'encrypted_password']) assert.ok(!(key in dto));
  await anon(() => assert.rejects(db.query('select phone from provider_profiles'), { code: '42501' }));
  await db.query("insert into decpro_private.closed_accounts values('user',$1,$1,now(),'Isolated test closure')", [ub]);
  assert.equal((await discover('V2 Empresa')).total, 0);
  await db.query("delete from decpro_private.closed_accounts where kind='user' and account_id=$1", [ub]);
});
test('invalid sort/UF/input is denied; out-of-range page reports truthful total and empty rows', async () => {
  for (const args of [['V2', '', '', 'ZZ', 1, 'name'], ['V2', '', '', '', 1, 'drop table'], ['x'.repeat(151), '', '', '', 1, 'name']]) assert.equal(await anon(() => rpc('decpro_public_discovery', args)), null);
  const empty = await discover('V2', 'photographer', '', '', 100000); assert.ok(empty.total > 0); assert.deepEqual(empty.rows, []);
});
test('new RPC preserves existing RLS policies and legacy signature, with no anonymous table grants', async () => {
  assert.equal((await db.query("select has_function_privilege('anon','public.decpro_public_discovery(text,text,text,text,integer,text)','execute') allowed")).rows[0].allowed, true);
  assert.equal((await db.query("select has_table_privilege('anon','public.provider_profiles','select') allowed")).rows[0].allowed, false);
  assert.equal((await db.query("select count(*)::int n from pg_proc where pronamespace='public'::regnamespace and proname='decpro_public_search'")).rows[0].n, 1);
  const migration = readFileSync('supabase/migrations/202610200001_decpro_public_discovery.sql', 'utf8');
  assert.doesNotMatch(migration, /create\s+table|alter\s+table|create\s+policy|drop\s+policy/i);
});

const pure = categoryLoader();
const searchParams = pure('src/lib/growth/search-params.ts');
test('shareable URLs retain all filters/order/page; malformed filters never silently broaden the query', () => {
  const { query, error } = searchParams.publicSearchParams({ q: '  Ana   Silva ', category: 'photographer', city: ' Cândido Mota ', state: 'sp', sort: 'price_asc', page: '2' });
  assert.equal(error, null); assert.equal(query.q, 'Ana Silva'); assert.equal(query.state, 'SP');
  const href = searchParams.publicSearchHref(query, 3), url = new URL(href, 'https://fixture.test');
  for (const [key, value] of Object.entries({ q: 'Ana Silva', category: 'photographer', city: 'Cândido Mota', state: 'SP', sort: 'price_asc', page: '3' })) assert.equal(url.searchParams.get(key), value);
  assert.equal(new URL(searchParams.publicSearchHref(query, 1), url).searchParams.has('page'), false);
  assert.equal(searchParams.publicSearchParams({ categoria: 'bartender' }).query.category, 'bartender', 'Portuguese alias');
  assert.equal(searchParams.publicSearchParams({ category: 'dj', categoria: 'bartender' }).query.category, 'dj');
  for (const invalid of [{ q: ['Ana', 'Other'] }, { state: 'ZZ' }, { page: '-1' }, { page: '1e2' }, { q: 'x'.repeat(151) }, { sort: 'unknown' }]) assert.ok(searchParams.publicSearchParams(invalid).error);
});
test('enhanced search falls back only for an absent RPC, and never drops an unsupported ordering', async () => {
  const calls = [], row = { id: 'id', slug: 'slug', trust: {} }, query = searchParams.publicSearchParams({}).query;
  const api = load('src/lib/growth/search.ts', { '@/lib/public-data': { anonymousClient: () => ({ rpc: async name => { calls.push(name); return name === 'decpro_public_discovery' ? { error: { code: 'PGRST202' } } : { data: { total: 1, rows: [row] }, error: null }; } }) } });
  const result = await api.searchPublicProviders(query); assert.equal(result.enhanced, false); assert.equal(result.result.total, 1); assert.equal(calls.length, 2);
  calls.length = 0; assert.equal((await api.searchPublicProviders({ ...query, sort: 'price_asc' })).result, null); assert.equal(calls.length, 1);
  for (const reply of [{ error: { code: '42501' } }, { data: null }, { data: { total: 1, rows: [null] } }]) {
    let count = 0; const denied = load('src/lib/growth/search.ts', { '@/lib/public-data': { anonymousClient: () => ({ rpc: async () => { count++; return reply; } }) } });
    assert.equal((await denied.searchPublicProviders(query)).result, null); assert.equal(count, 1);
  }
});
test('public search renders honest empty/out-of-range/error states and functional combined-filter forms', async () => {
  const categories = JSON.parse(readFileSync('src/components/landing/catalog-snapshot.json'));
  for (const [total, page] of [[0, 1], [30, 10]]) {
    const loader = categoryLoader({ '@/components/landing/catalog-data': { loadLandingCatalog: async () => categories }, '@/lib/growth/search': { searchPublicProviders: async () => ({ result: { total, rows: [] }, enhanced: true, error: null }) } });
    const html = renderToStaticMarkup(await loader('src/app/buscar/page.tsx').default({ searchParams: Promise.resolve({ page: String(page), q: 'Ana', city: 'Assis', state: 'SP', sort: 'price_desc' }) }));
    assert.match(html, /role="search"/); assert.match(html, /name="sort"/); assert.match(html, /name="state"/); assert.match(html, /Limpar filtros/);
    assert.match(html, total ? /Esta página não tem resultados/ : /Nenhum profissional encontrado/);
    if (total) assert.match(html, /sort=price_desc/);
  }
});
test('expired sessions cannot block anonymous search/regional pages; private regional-looking paths stay guarded', async () => {
  let calls = 0;
  const proxy = load('src/proxy.ts', { '@/lib/security-headers': { contentSecurityPolicy: () => "default-src 'self'" }, '@supabase/ssr': { createServerClient: () => { calls++; return { auth: { getClaims: async () => ({ data: null }) } }; } } });
  for (const path of ['/buscar', '/fotografos/assis-sp', '/p/v2-empresa-0', '/api/location']) {
    const before = calls, response = await proxy.proxy(new NextRequest('https://fixture.test' + path, { headers: { cookie: 'sb-old-auth=expired' } }));
    assert.equal(response.status, 200); assert.equal(calls, before); assert.match(response.headers.get('cache-control'), /no-store/);
  }
  for (const path of ['/cliente/assis-sp', '/profissional/assis-sp', '/eventos/assis-sp', '/daniel/olimbo@@/decpro22/assis-sp']) assert.equal((await proxy.proxy(new NextRequest('https://fixture.test' + path))).status, 307);
});
test('location API denies invalid coordinates before consuming quota or contacting external services', async () => {
  let calls = 0;
  const handler = load('src/app/api/location/route.ts', { '@/lib/public-data': { anonymousClient: () => ({ rpc: async () => { calls++; return { data: true }; } }) }, '@/lib/reverse-location': { reverseLocation: async () => ({ city: 'Assis', state: 'SP' }) } });
  for (const body of ['{"latitude":91,"longitude":0}', '{"latitude":0,"longitude":181}', '{"latitude":1e309,"longitude":0}', '{"latitude":"-22","longitude":0}']) assert.equal((await handler.POST(new Request('https://fixture.test/api/location', { method: 'POST', headers: { origin: 'https://fixture.test' }, body }))).status, 400);
  assert.equal(calls, 0);
  assert.equal((await handler.POST(new Request('https://fixture.test/api/location', { method: 'POST', headers: { origin: 'https://fixture.test' }, body: '{"latitude":-22,"longitude":-50}' }))).status, 200); assert.equal(calls, 1);
});
test('location accepts coordinates split across stream chunks at the supported size limit', async () => {
  let calls = 0;
  const handler = load('src/app/api/location/route.ts', {
    '@/lib/public-data': { anonymousClient: () => ({ rpc: async () => ({ data: true }) }) },
    '@/lib/reverse-location': { reverseLocation: async (latitude, longitude) => {
      calls++;
      assert.equal(latitude, -22);
      assert.equal(longitude, -50);
      return { city: 'Assis', state: 'SP' };
    } },
  });
  const bytes = new TextEncoder().encode('{"latitude":-22,"longitude":-50}'.padEnd(256));
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, 20));
      controller.enqueue(bytes.subarray(20));
      controller.close();
    },
  });
  const response = await handler.POST(new Request('https://fixture.test/api/location', {
    method: 'POST', headers: { origin: 'https://fixture.test' }, body, duplex: 'half',
  }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { city: 'Assis', state: 'SP' });
  assert.equal(calls, 1);
});
test('reverse geocoder reads split UTF-8 city names and returns the matching region', async () => {
  const encoded = new TextEncoder().encode(JSON.stringify({
    results: [{ country_code: 'br', city: 'São Paulo', state_code: 'BR-SP' }],
  }));
  const split = encoded.indexOf(0xc3) + 1;
  const { reverseLocation } = load('src/lib/reverse-location.ts', {
    '../../public/data/landing-cities.json': [],
    '@/components/landing/catalog': { resolveLandingRegion: query => query },
  }, {
    process: { env: { GEOAPIFY_API_KEY: 'fixture-key' } },
    AbortSignal,
    fetch: async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(encoded.subarray(0, split));
        controller.enqueue(encoded.subarray(split));
        controller.close();
      },
    })),
  });
  assert.equal(await reverseLocation(-23.55, -46.63), 'São Paulo - SP');
});
test('public profile contact keeps only a valid internal profile intent after login', () => {
  const { landingDestination, landingAccess } = pure('src/lib/landing-destination.ts'), path = '/cliente/profissionais/20000000-0000-4000-8000-000000000002';
  assert.equal(landingDestination(path), path); assert.equal(new URL(landingAccess(path), 'https://fixture.test').searchParams.get('next'), path);
  for (const invalid of [path + '/admin', '/cliente/profissionais/not-a-uuid', '//outside.invalid' + path, '/cliente/profissionais/%2f..%2fadmin']) assert.equal(landingDestination(invalid), null);
});
