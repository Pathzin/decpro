import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fixture, a, ua, ub, customer } from './macrophase-fixture.mjs';
import { categoryLoader } from '../scripts/category-preview.mjs';

let db, rpc, as, provider, request, quote, contract;
const second = '30000000-0000-4000-8000-000000000002';
const key = n => '99000000-0000-4000-8000-' + String(n).padStart(12, '0');
const requestData = { service: 'Cobertura da cerimônia', event_type: 'Casamento', city: 'Assis', state: 'SP', event_date: '2035-11-15', budget: '2000', service_details: { detail_1: '4' } };
const offerings = [{ kind: 'package', name: 'Cerimônia', description: 'Quatro horas de cobertura', price: 1200 }, { kind: 'service', name: 'Ensaio', description: '', price: null }];
async function anon(fn) { await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)"); try { return await fn(); } finally { await db.exec('reset role'); } }
before(async () => {
  ({ db, rpc, as } = await fixture());
  provider = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery,public_slug,starting_price,phone) values($1,'photographer','Profissional QA','Servicos QA','Assis','SP',true,true,'servicos-qa',900,'11999999999') returning id", [a])).rows[0].id;
  await db.query("insert into auth.users(id,email) values($1,'segundo@example.test');", [second]);
  await db.query("insert into decpro_accounts(user_id,account_type) values($1,'client')", [second]);
  await db.query("insert into client_profiles(user_id,full_name,phone,city,state,budget) values($1,'Outra pessoa','11999999999','Assis','SP',2000)", [second]);
});
after(() => db?.close());

test('public offerings start empty and never borrow private event/proposal fields', async () => {
  const dto = await anon(() => rpc('decpro_public_profile', ['servicos-qa']));
  assert.deepEqual(dto.offerings, []); assert.deepEqual(dto.service_details, {}); assert.equal(dto.quote_enabled, true); assert.equal(dto.phone, null);
  assert.ok(!JSON.stringify(dto).includes('document_number'));
  await as(ua, async () => {
    await rpc('decpro_save_public_services', [provider, offerings, { detail_1: '4', detail_3: 'Cerimônia' }, 'photographer']);
    const edit = await rpc('decpro_provider_public_services', [provider]);
    assert.equal(edit.config.category, 'photographer'); assert.equal(edit.details.detail_1, '4'); assert.deepEqual(edit.offerings, offerings);
  });
  const published = await anon(() => rpc('decpro_public_profile', ['servicos-qa']));
  assert.deepEqual(published.offerings, offerings); assert.equal(published.service_details.detail_3, 'Cerimônia'); assert.equal(published.trust.verified, false);
  assert.equal(published.service_fields.find(f => f.key === 'detail_1').label, 'Duração (horas)');
});
test('service editing denies another owner/client/anonymous and rejects invalid schemas or prices', async () => {
  for (const actor of [ub, customer]) await as(actor, async () => {
    await assert.rejects(rpc('decpro_provider_public_services', [provider]), { code: '42501' });
    await assert.rejects(rpc('decpro_save_public_services', [provider, offerings, {}, 'photographer']), { code: '42501' });
  });
  await anon(() => assert.rejects(rpc('decpro_provider_public_services', [provider]), { code: '42501' }));
  await as(ua, async () => {
    for (const invalid of [[{ ...offerings[0], price: -1 }], [{ ...offerings[0], price: '100' }], [{ ...offerings[0], price: 1.234 }], [{ ...offerings[0], name: '' }], Array(13).fill(offerings[0])]) await assert.rejects(rpc('decpro_save_public_services', [provider, invalid, {}, 'photographer']));
    await assert.rejects(rpc('decpro_save_public_services', [provider, offerings, { not_a_field: 'private' }, 'photographer']));
    await assert.rejects(db.query('update provider_profiles set public_offerings=$2 where id=$1', [provider, []]), { code: '42501' });
  });
  assert.deepEqual((await anon(() => rpc('decpro_public_profile', ['servicos-qa']))).offerings, offerings);
});
test('category changes hide incompatible public details and publication OFF hides everything', async () => {
  await db.query("update provider_profiles set category_id='buffet' where id=$1", [provider]);
  await as(ua,()=>assert.rejects(rpc('decpro_save_public_services',[provider,offerings,{detail_1:'4'},'photographer']),/category changed/));
  const changed = await anon(() => rpc('decpro_public_profile', ['servicos-qa']));
  assert.deepEqual(changed.service_details, {}); assert.deepEqual(changed.service_fields, []);
  await as(ua, async () => assert.deepEqual((await rpc('decpro_provider_public_services', [provider])).details, {}));
  await db.query("update provider_profiles set category_id='photographer',public_discovery=false where id=$1", [provider]);
  assert.equal(await anon(() => rpc('decpro_public_profile', ['servicos-qa'])), null);
  await anon(() => assert.rejects(db.query("select decpro_private.profile_without_public_services('servicos-qa',1)"), { code: '42501' }));
  await db.query('update provider_profiles set public_discovery=true where id=$1', [provider]);
});
test('request tracking reuses idempotent request/conversation/notification without exposing drafts', async () => {
  await as(customer, async () => {
    request = await rpc('decpro_request_commercial_quote', [provider, requestData, key(1)]);
    assert.equal(await rpc('decpro_request_commercial_quote', [provider, requestData, key(1)]), request);
    const rows = (await rpc('decpro_client_requests_page')).rows;
    assert.equal(rows.length, 1); assert.equal(rows[0].status, 'sent'); assert.ok(rows[0].conversation_id); assert.equal(rows[0].proposal_id, null);
  });
  assert.equal((await db.query('select count(*)::int n from supplier_requests where request_key=$1', [key(1)])).rows[0].n, 1);
  assert.equal((await db.query('select count(*)::int n from conversations where provider_id=$1', [provider])).rows[0].n, 1);
  const lead = (await db.query('select lead_id from supplier_requests where id=$1', [request])).rows[0].lead_id;
  await as(ua, async () => {
    await rpc('decpro_read_commercial_lead', [a, lead]);
    quote = await rpc('decpro_create_proposal', [a, lead, key(2)]);
    await rpc('decpro_save_category_proposal', [a, quote, 1, { title: 'Proposta QA', expires_on: '2035-12-01', discount: '0', suggested_deposit: '0', items: [{ description: 'Cerimônia', quantity: '1', unit_price: '1200', discount: '0' }], service_details: {} }]);
  });
  await as(customer, async () => { const row = (await rpc('decpro_client_requests_page')).rows[0]; assert.equal(row.status, 'read'); assert.equal(row.proposal_id, null); });
  await as(ua, () => rpc('decpro_send_proposal', [a, quote, 1]));
  await as(customer, async () => {
    const row = (await rpc('decpro_client_requests_page')).rows[0]; assert.equal(row.proposal_id, quote); assert.equal(row.proposal_state, 'sent');
    for (const field of ['organization_id', 'lead_id', 'request_data', 'notes', 'document_number', 'email', 'total']) assert.ok(!(field in row));
    await rpc('decpro_respond_proposal', [quote, 1, 'accepted']);
  });
});
test('accepted proposal links the same existing contract, with client isolation and bounded pagination', async () => {
  await as(ua, async () => { contract = await rpc('decpro_create_managed_contract', [a, { title: 'Contrato QA', deposit_type: 'fixed', deposit_value: '0', final_due_date: '2035-11-01', payment_model: 'single' }, key(3), quote]); });
  await as(customer, async () => { assert.equal((await rpc('decpro_client_requests_page')).rows[0].contract_id, contract); assert.deepEqual((await rpc('decpro_client_requests_page', [100000])).rows, []); });
  await as(second, async () => assert.equal((await rpc('decpro_client_requests_page')).total, 0));
  await as(ub, () => assert.rejects(rpc('decpro_client_requests_page'), { code: '42501' }));
  await anon(() => assert.rejects(rpc('decpro_client_requests_page'), { code: '42501' }));
});
test('existing write quota rejects abusive new sends and preserves idempotent retry', async () => {
  await as(customer, async () => {
    // The quota row is private; set it as the fixture owner, then restore the actor.
    await db.exec('reset role'); await db.query("insert into decpro_private.write_attempts values($1,300,now()) on conflict(user_id) do update set attempts=300,window_started_at=now()", [customer]); await db.exec('set role authenticated');
    assert.equal(await rpc('decpro_request_commercial_quote', [provider, requestData, key(1)]), request);
    await assert.rejects(rpc('decpro_request_commercial_quote', [provider, requestData, key(99)]), { code: '54000' });
  });
  assert.equal((await db.query('select count(*)::int n from supplier_requests where request_key=$1', [key(99)])).rows[0].n, 0);
});
test('request pages are bounded to 12 with stable ordering and no repeated conversations', async () => {
  await as(customer, async () => {
    for (let n = 10; n < 23; n++) await rpc('decpro_request_commercial_quote', [provider, requestData, key(n)]);
    const first = await rpc('decpro_client_requests_page', [1]), next = await rpc('decpro_client_requests_page', [2]);
    assert.equal(first.total, 14); assert.equal(first.rows.length, 12); assert.equal(next.rows.length, 2);
    assert.equal(new Set([...first.rows, ...next.rows].map(row => row.id)).size, 14);
    assert.equal(new Set([...first.rows, ...next.rows].map(row => row.conversation_id)).size, 1);
  });
});

const native = createRequire(import.meta.url), pure = categoryLoader();
function loadCode(file, deps) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, FormData, TextEncoder, require: name => name in deps ? deps[name] : native(name) });
  return exports;
}
const parser = loadCode('src/lib/commercial/request-input.ts', { '@/lib/workspace/validation': pure('src/lib/workspace/validation.ts'), '@/lib/marketplace/profile-options': pure('src/lib/marketplace/profile-options.ts') });
function form(overrides = {}) { const f = new FormData(); for (const [field, value] of Object.entries({ ...requestData, service_details: '{}', provider_id: '40000000-0000-4000-8000-000000000001', request_key: key(1), ...overrides })) f.set(field, value); return f; }
test('request input rejects malformed values without silently truncating client intent', () => {
  assert.equal(parser.quoteRequestInput(form({ state: 'sp' })).state, 'SP');
  for (const invalid of [{ state: 'ZZ' }, { event_date: '2035-02-30' }, { budget: 'NaN' }, { guests: '-1' }, { service: 'x'.repeat(501) }, { service_details: '[]' }, { service_details: '{bad' }, { service_details: '{"detail_1":4}' }, { notes: 'é'.repeat(4001) }]) assert.throws(() => parser.quoteRequestInput(form(invalid)));
});
test('successful request keeps supplier/key, refreshes tracking and redirects; invalid input never sends', async () => {
  let calls = 0, args; const refreshed = [];
  const actions = loadCode('src/app/comercial/actions.ts', {
    '@/lib/commercial/proposal-input': {}, '@/lib/commercial/request-input': parser,
    '@/lib/marketplace/demo': { demoMutationError: () => null }, 'next/cache': { revalidatePath: path => refreshed.push(path) }, 'next/navigation': { redirect: path => { throw Error('REDIRECT ' + path); } },
    '@/lib/workspace/access': {}, '@/lib/events/intake': {}, '@/lib/workspace/validation': pure('src/lib/workspace/validation.ts'),
    '@/lib/marketplace/data': { clientIdentity: async () => ({ supabase: { rpc: async (_name, input) => { calls++; args = input; return { data: key(6), error: null }; } } }) },
  });
  assert.ok((await actions.requestCommercialQuote({}, form({ budget: '-1' }))).error); assert.equal(calls, 0);
  await assert.rejects(actions.requestCommercialQuote({}, form()), new RegExp('REDIRECT /cliente/solicitacoes\\?sent=' + key(6)));
  assert.equal(args.p_provider, form().get('provider_id')); assert.equal(args.p_key, key(1)); assert.ok(refreshed.includes('/cliente/solicitacoes'));
});
test('public profile renders real optional services, price, empty gallery, quote intent and optimized portfolio', () => {
  const load = categoryLoader(), View = load('src/components/growth/public-profile-view.tsx').PublicProfileView;
  const p = { id: key(8), slug: 'perfil-qa', name: 'Pessoa', company: 'Empresa', category: 'Fotógrafos', city: 'Assis', state: 'SP', description: '', starting_price: 900, experience_years: null, trust: { verified: false, rating: null, review_count: 0, response_hours: null, completed_events: 0 }, offerings, service_fields: [{ key: 'detail_1', label: 'Cobertura' }], service_details: { detail_1: 'Cerimônia' }, quote_enabled: true };
  const html = renderToStaticMarkup(React.createElement(View, { p }));
  for (const text of ['900', 'Serviços e pacotes', 'Preço sob consulta', 'Cerimônia', 'não publicou fotos', 'Ainda não possui avaliações', 'solicitar-orcamento']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /✓ Perfil verificado/);
  const image = key(9) + '.optimized.webp';
  const gallery = renderToStaticMarkup(React.createElement(View, { p: { ...p, portfolio_total: 13, portfolio: [{ image, caption: 'Foto real QA' }, { image: key(10) + '.optimized.webp' }, { image: key(11) + '.optimized.webp' }] } }));
  assert.ok(gallery.includes(image.replace('.optimized.', '.thumb.'))); assert.ok(gallery.includes('href="/p/perfil-qa/imagem/' + image)); assert.match(gallery, /loading="lazy"/); assert.match(gallery, /rel="next"/);
  assert.match(gallery, /srcSet="[^"]+ 640w, [^"]+ 1600w"|srcset="[^"]+ 640w, [^"]+ 1600w"/); assert.match(gallery, /aria-haspopup="dialog"/); assert.doesNotMatch(gallery, /target="_blank"[^>]*Ampliar/);
  assert.ok(gallery.indexOf('public-portfolio-title') < gallery.indexOf('>Sobre<'), 'portfolio comes right after the profile header');
  const { wrapIndex } = load('src/components/growth/portfolio-viewer.tsx');
  assert.equal(wrapIndex(2, 1, 3), 0); assert.equal(wrapIndex(0, -1, 3), 2); assert.equal(wrapIndex(1, 1, 3), 2); assert.equal(wrapIndex(0, 1, 0), 0);
});
test('quote CTA allowlist accepts only exact existing request path', () => {
  const { landingDestination } = pure('src/lib/landing-destination.ts'), path = '/cliente/profissionais/' + key(8) + '/solicitar-orcamento';
  assert.equal(landingDestination(path), path);
  for (const bad of [path + '/extra', '//outside.test' + path, path.replace(key(8), 'invalid')]) assert.equal(landingDestination(bad), null);
});
test('request cards and contract notices show actual statuses and existing destinations', () => {
  const load = categoryLoader({ '@/lib/commercial/client-requests': {}, '@/lib/marketplace/data': { date: s => s } });
  const List = load('src/components/commercial/client-requests.tsx').ClientRequestList;
  const row = { id: key(1), service: 'Cerimônia', company: 'Empresa', created_at: '2035-01-01', status: 'proposal', proposal_id: key(2), proposal_state: 'draft', conversation_id: key(3), contract_id: key(4) };
  const html = renderToStaticMarkup(React.createElement(List, { data: { total: 1, rows: [row] } }));
  for (const destination of ['conversas', 'propostas', 'gastos']) assert.ok(html.includes('/cliente/' + destination)); assert.match(html, /Em revisão/);
  const Notice = load('src/components/commercial/proposal-contract-link.tsx').ProposalContractLink;
  const contractHTML = renderToStaticMarkup(React.createElement(Notice, { id: key(4) })); assert.match(contractHTML, /Ver registro e pagamentos/); assert.doesNotMatch(contractHTML, /Contrato pendente/);
  const acceptedHTML = renderToStaticMarkup(React.createElement(Notice)); assert.match(acceptedHTML, /já compromete seu orçamento/); assert.match(acceptedHTML, /href="\/cliente\/gastos"/); assert.doesNotMatch(acceptedHTML, /Contrato pendente|assinar|Gerar contrato/);
});
test('region changes preserve discovery fields and never turn a UF into a proposal status', () => {
  const { isClientDiscoveryRoute, clientRegionHref, discoveryRegionFields } = pure('src/lib/marketplace/portal-navigation.ts');
  assert.equal(isClientDiscoveryRoute('/cliente/fotografos'), true); assert.equal(isClientDiscoveryRoute('/cliente/solicitacoes'), false);
  assert.equal(clientRegionHref('/cliente/propostas', 'Assis', 'SP'), '/cliente/propostas');
  assert.equal(clientRegionHref('/cliente/favoritos', 'Assis', 'SP'), '/cliente/favoritos?city=Assis&state=SP');
  for (const key of ['q', 'event_date', 'sort', 'budget', 'ids']) assert.ok(discoveryRegionFields.includes(key)); assert.ok(!discoveryRegionFields.includes('page'));
});
test('profile metadata and page use the same portfolio page; extra pages are not separately indexed', async () => {
  const calls = [], p = { company: 'Empresa', category: 'Fotografia', city: 'Assis', state: 'SP', description: '', trust: { rating: null, review_count: 0 } };
  const route = categoryLoader({ '@/lib/growth/data': { publicProfile: async (slug, page) => { calls.push({ slug, page }); return p; } }, '@/lib/public-data': { siteOrigin: () => 'https://fixture.test' }, '@/lib/marketplace/data': { page: search => Number(search.page) || 1 }, 'next/headers': { headers: async () => new Headers() } })('src/app/p/[slug]/page.tsx');
  const props = { params: Promise.resolve({ slug: 'empresa' }), searchParams: Promise.resolve({ page: '2' }) };
  const metadata = await route.generateMetadata(props); await route.default(props);
  assert.equal(metadata.robots.index, false); assert.equal(metadata.alternates.canonical, 'https://fixture.test/p/empresa');
  assert.deepEqual(calls, [{ slug: 'empresa', page: 2 }, { slug: 'empresa', page: 2 }]);
});
test('client proposal contract lookup is bounded and explicitly scoped to the client UUID', async () => {
  const filters = [];
  const query = { select: () => query, eq: (key, value) => { filters.push([key, value]); return query; }, in: (key, value) => { filters.push([key, value]); return Promise.resolve({ data: [{ quote_id: 'proposal', id: 'contract' }], error: null }); } };
  const data = loadCode('src/lib/commercial/data.ts', { 'server-only': {}, '@/lib/workspace/access': {}, '@/lib/workspace/validation': {}, 'next/navigation': {},
    '@/lib/marketplace/data': { clientIdentity: async () => ({ user: { id: customer }, supabase: { from: () => query } }), page: () => 1, text: () => '', rpc: async () => ({ total: 2, rows: [{ id: 'proposal', proposal_state: 'accepted' }, { id: 'draft', proposal_state: 'draft' }] }) } });
  const result = await data.proposalPage({}, true);
  assert.equal(result.rows[0].contract_id, 'contract'); assert.equal(result.rows[1].contract_id, undefined);
  assert.equal(filters[0][0], 'client_id'); assert.equal(filters[0][1], customer); assert.equal(filters[1][0], 'quote_id'); assert.equal(filters[1][1].length, 1); assert.equal(filters[1][1][0], 'proposal');
});
test('client signup and completion resume only an allowlisted supplier intent', async () => {
  const user = { id: key(77), email: 'signup-qa@example.test' }, target = '/cliente/profissionais/' + key(8) + '/solicitar-orcamento';
  const supabase = { auth: { signOut: async () => ({ error: null }), signUp: async () => ({ data: { user, session: { user } }, error: null }), getUser: async () => ({ data: { user }, error: null }) }, rpc: async () => ({ error: null }) };
  const actions = loadCode('src/app/cadastro/cliente/actions.ts', { '@/lib/registration-fields': pure('src/lib/registration-fields.ts'), '@/lib/legal': pure('src/lib/legal.ts'), '@/lib/landing-destination': pure('src/lib/landing-destination.ts'), 'next/headers': { cookies: async () => ({ delete() {} }) }, 'next/navigation': { redirect: path => { throw Error('REDIRECT ' + path); } }, '@/lib/supabase/server': { createClient: async () => supabase }, '@/lib/admin': { ADMIN_COOKIE: 'qa' }, '@/lib/auth': { requireIdentity: async () => ({ supabase, user }) }, '@/lib/marketplace/account': { accountRecord: async () => 'client' } });
  const fields = form({ full_name: 'Ana Silva', phone: '11999999999', email: user.email, password: 'synthetic-pass', confirm_password: 'synthetic-pass', legal_accept: 'on', next: target });
  await assert.rejects(actions.signupClient({}, fields), error => error.message === 'REDIRECT ' + target);
  await assert.rejects(actions.finishClientRegistration({}, fields), error => error.message === 'REDIRECT ' + target);
  fields.set('next', 'https://outside.test'); await assert.rejects(actions.finishClientRegistration({}, fields), error => error.message === 'REDIRECT /cliente');
});
test('pending tracking migration is an unavailable state with existing conversation/proposal paths', async () => {
  const helper = loadCode('src/lib/commercial/client-requests.ts', { 'server-only': {}, '@/lib/marketplace/data': { clientIdentity: async () => ({ supabase: { rpc: async () => ({ error: { code: 'PGRST202' } }) } }) } });
  const data = await helper.clientRequests(); assert.ok(data.error); assert.equal(data.rows.length, 0);
  const load = categoryLoader({ '@/lib/commercial/client-requests': { clientRequests: async () => data }, '@/lib/marketplace/data': { date: value => value } });
  const html = renderToStaticMarkup(await load('src/components/commercial/client-requests.tsx').ClientRequestsPanel({}));
  assert.match(html, /aguarda atualização do banco/); assert.match(html, /href="\/cliente\/propostas"/); assert.match(html, /href="\/cliente\/conversas"/); assert.doesNotMatch(html, /Você ainda não enviou/);
});
