import {readFileSync,existsSync} from '../scripts/source-files.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const nativeRequire = createRequire(import.meta.url);
const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const redirect = path => { throw new Error(`REDIRECT:${path}`); };
function load(file, dependencies = {}, cache = new Map()) {
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  cache.set(file, exports);
  const code = ts.transpileModule(readFileSync(resolve(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, { exports, Date, Map, Set, URLSearchParams, Intl, process: { env: {} }, require(name) {
    if (name in dependencies) return dependencies[name];
    if (name === 'server-only') return {};
    if (name.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => `market_${key}` }) };
    if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if (name === 'next/link') return {useLinkStatus:()=>({pending:false}), __esModule: true, default: ({ children, ...props }) => React.createElement('a',{...props,prefetch:undefined},children) };
    if (name === 'next/image') return { __esModule: true, default: props => { const attributes={...props};for(const key of ["unoptimized","priority","fill"])delete attributes[key];return React.createElement("img",attributes); } };
    if (name.startsWith('@/') || name.startsWith('.')) {
      const base = name.startsWith('@/') ? resolve(root, 'src', name.slice(2)) : resolve(root, dirname(file), name);
      const path = ['.ts', '.tsx'].map(extension => base + extension).find(existsSync);
      if (path) return load(path.slice(root.length + 1), dependencies, cache);
    }
    return nativeRequire(name);
  } }, { filename: file });
  return exports;
}

function identityHarness(type, { profile = true, accountError = false } = {}) {
  const queried = [];
  const supabase = { rpc:async()=>({data:true,error:null}), auth: { getUser: async () => ({ data: { user: { id: 'client-user', user_metadata: { account_type: 'decorator' } } }, error: null }) },
    from(table) {
      queried.push(table);
      const query = { select() { return this; }, eq() { return this; }, async maybeSingle() {
        return { data: { account_type: type }, error: accountError };
      }, async single() { return { data: profile ? { user_id: 'client-user', full_name: 'Client fixture', city: 'Assis', state: 'SP', budget: 1000 } : null, error: null }; } };
      return query;
    },
  };
  const dependencies = { 'next/navigation': { redirect }, '@/lib/supabase/server': { createClient: async () => supabase },
    '@/lib/workspace/images': { thumbnailPath: path => path.replace('.optimized.webp', '.thumb.webp') },
    react: { ...React, cache: fn => fn },
  };
  const cache = new Map();
  return { supabase, queried, auth: load('src/lib/auth.ts', dependencies, cache), data: load('src/lib/marketplace/data.ts', dependencies, cache), dependencies };
}

test('persisted client/provider account types redirect before any SaaS membership query', async () => {
  for (const [type, path] of [['client', '/cliente'], ['provider', '/profissional']]) {
    const h = identityHarness(type);
    await assert.rejects(h.auth.getWorkspace(), new RegExp(`REDIRECT:${path}$`));
    assert.deepEqual(h.queried, ['decpro_accounts']);
  }
  await assert.rejects(identityHarness('client', { accountError: true }).auth.getWorkspace(), /tipo da conta/);
});

test('client portal rejects decorator accounts and recovers incomplete client profiles', async () => {
  const decorator = identityHarness('decorator');
  await assert.rejects(decorator.data.clientIdentity(), /REDIRECT:\/dashboard$/);
  assert.deepEqual(decorator.queried, ['decpro_accounts']);
  const incomplete = identityHarness('client', { profile: false });
  await assert.rejects(incomplete.data.clientIdentity(), /REDIRECT:\/cadastro\/cliente\?completar=1$/);
  const client = identityHarness('client');
  assert.equal((await client.data.clientIdentity()).profile.budget, 1000);
});

test('email/password login uses database account type and does not ask for profile selection again', async () => {
  for (const [type, path] of [['client', '/cliente'], ['provider', '/profissional'], ['decorator', '/dashboard']]) {
    let workspaceCalls = 0;
    const h = identityHarness(type);
    h.supabase.auth.signInWithPassword = async () => ({ error: null });
    const actions = load('src/app/auth/actions.ts', { ...h.dependencies,
      'next/headers': { cookies: async () => ({ delete() {} }) },
      '@/lib/admin': { ADMIN_COOKIE: 'test-cookie' }, '@/lib/organization-input': {},
      '@/lib/auth': { getWorkspace: async () => { workspaceCalls++; return { organization: { status: 'active' } }; }, workspacePath: () => '/dashboard' },
    });
    const form = new FormData(); form.set('email', 'fixture@example.test'); form.set('password', 'test-password');
    await assert.rejects(actions.login({}, form), new RegExp(`REDIRECT:${path}$`));
    assert.equal(workspaceCalls, type === 'decorator' ? 1 : 0);
  }
});

test('client signup replaces prior identity and keeps budget in the guarded normalized profile RPC', async () => {
  const events = [], user = { id: 'new-client', email: 'client@example.test' };
  const supabase = { auth: {
    signOut: async options => { events.push(['signOut', options.scope]); return { error: null }; },
    signUp: async input => { events.push(['signUp', input]); return { data: { user, session: { user } }, error: null }; },
    getUser: async () => ({ data: { user }, error: null }),
  }, rpc: async (name, args) => { events.push([name, args]); return { error: null }; } };
  const actions = load('src/app/cadastro/cliente/actions.ts', { 'next/navigation': { redirect },
    'next/headers': { cookies: async () => ({ delete: name => events.push(['delete', name]) }) },
    '@/lib/supabase/server': { createClient: async options => { assert.equal(options.requireCookieWrites, true); return supabase; } },
    '@/lib/admin': { ADMIN_COOKIE: 'test-admin-cookie' }, '@/lib/auth': {}, '@/lib/marketplace/account': {},
  });
  const form = new FormData();
  for (const [key, value] of Object.entries({ full_name: 'Client fixture', email: user.email, password: 'password-fixture', confirm_password: 'password-fixture', phone: '11999999999', city: 'Assis', state: 'SP', budget: '1000.50', legal_accept: 'on' })) form.set(key, value);
  await assert.rejects(actions.signupClient({}, form), /REDIRECT:\/cliente$/);
  assert.equal(events[1][0], 'signOut');
  const input = events.find(e => e[0] === 'signUp')[1];
  assert.equal(input.email, user.email); assert.equal(input.password, form.get('password'));
  assert.deepEqual(Object.keys(input.options.data), ['full_name']);
  assert.ok(events.findIndex(e => e[0] === 'decpro_register_client_account') < events.findIndex(e => e[0] === 'decpro_save_client'));
  assert.equal(events.find(e => e[0] === 'decpro_save_client')[1].p_budget, 1000.50);
  assert.ok(!events.some(e => e[0] === 'create_organization'));
});

test('client signup refuses stale administrative identity before profile writes', async () => {
  let mutations = 0, signouts = 0;
  const newUser = { id: 'new-client', email: 'client@example.test' };
  const supabase = { auth: { signOut: async () => { signouts++; return { error: null }; }, signUp: async () => ({ data: { user: newUser, session: { user: newUser } }, error: null }), getUser: async () => ({ data: { user: { id: 'old-admin', email: 'admin@example.test' } }, error: null }) }, rpc: async () => { mutations++; return { error: null }; } };
  const actions = load('src/app/cadastro/cliente/actions.ts', { 'next/navigation': { redirect }, 'next/headers': { cookies: async () => ({ delete() {} }) }, '@/lib/supabase/server': { createClient: async () => supabase }, '@/lib/admin': {}, '@/lib/auth': {}, '@/lib/marketplace/account': {} });
  const form = new FormData();
  for (const [k, v] of Object.entries({ full_name: 'Client fixture', email: newUser.email, password: 'fixture-password', confirm_password: 'fixture-password', phone: '11999999999', city: 'Assis', state: 'SP', budget: '1000', legal_accept: 'on' })) form.set(k, v);
  assert.match((await actions.signupClient({}, form)).error, /validar a nova conta/);
  assert.equal(mutations, 0); assert.equal(signouts, 2);
});

test('an interrupted client registration resumes only the verified identity without creating another Auth user', async () => {
  const calls = [];
  const supabase = { rpc: async (name,args) => { calls.push(name);if(name==='decpro_save_client')assert.equal(args.p_budget,25000.50);return { error: null }; } };
  const dependencies = { 'next/navigation': { redirect }, 'next/headers': {}, '@/lib/supabase/server': {}, '@/lib/admin': {},
    '@/lib/auth': { requireIdentity: async () => ({ user: { id: 'unfinished-user' }, supabase }) },
    '@/lib/marketplace/account': { accountRecord: async () => undefined },
  };
  const form = new FormData(); form.set('budget', '25.000,50');form.set('full_name','João da Silva');form.set('phone','11999999999');form.set('city','Assis');form.set('state','SP');form.set('legal_accept','on');
  const actions = load('src/app/cadastro/cliente/actions.ts', dependencies);
  await assert.rejects(actions.finishClientRegistration({}, form), /REDIRECT:\/cliente$/);
  assert.deepEqual(calls, ['decpro_record_legal_acceptance','decpro_save_identity','decpro_register_client_account', 'decpro_save_client']);
  const decorator = load('src/app/cadastro/cliente/actions.ts', { ...dependencies, '@/lib/marketplace/account': { accountRecord: async () => 'decorator' } });
  assert.match((await decorator.finishClientRegistration({}, form)).error, /conta de cliente/);
  assert.equal(calls.length, 4);
});

test('message cursor is bounded, stable for equal timestamps and rejects filter injection', async () => {
  const calls = [], id = '10000000-0000-4000-8000-000000000001';
  const query = { select() { return this; }, eq(...args) { calls.push(['eq', ...args]); return this; }, order(...args) { calls.push(['order', ...args]); return this; }, limit(size) { calls.push(['limit', size]); return this; }, or(expression) { calls.push(['or', expression]); return this; }, single: async () => ({ data: { id }, error: null }), then: resolve => resolve({ data: [], error: null }) };
  const actions = load('src/app/conversation-actions.ts', { '@/lib/auth': { requireIdentity: async () => ({ supabase: { from: () => query } }) }, '@/lib/marketplace/data': {} });
  await actions.messagePage(id, { created_at: '2026-10-07T12:00:00.123456+00:00', id });
  assert.ok(calls.some(e => e[0] === 'limit' && e[1] === 40));
  assert.ok(calls.some(e => e[0] === 'or' && e[1].includes(`id.lt.${id}`)));
  await assert.rejects(actions.messagePage(id, { created_at: '2026-10-07T12:00:00Z),id.gt.0', id }), /Cursor inválido/);
});

const provider = { id: '20000000-0000-4000-8000-000000000001', professional_name: 'Profissional de teste', company_name: 'Empresa de teste', category_id: 'photographer', category_name: 'Fotografia', city: 'Assis', state: 'SP', starting_price: 1200, avatar_path: null, cover_path: null, availability: null };
const contract = { id: '30000000-0000-4000-8000-000000000001', company_name: provider.company_name, full_name: 'Cliente de teste', description: 'Contrato de teste', total: 1200, deposit_amount: 120, paid: 200, reported: 50, status: 'confirmed', final_due_date: '2027-10-15', next_due: '2027-09-15' };
const money = n => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
let previewPath="/cliente/fotografos";
const uiDependencies = {
  'next/navigation': { usePathname: () => previewPath, useSearchParams: () => new URLSearchParams(), useRouter: () => ({ replace() {} }), redirect },
  '@/app/auth/actions': { logout: async () => {} }, '@/app/cliente/actions': {}, '@/app/provider-actions': {},
  '@/app/conversation-actions': {}, '@/lib/supabase/browser': {},
  '@/lib/workspace/images': { thumbnailPath: path => path },
  '@/lib/marketplace/data': { money, date: value => value || '—', page: search => Number(search.page) || 1, text: (search, key) => search[key] || '' },
};
const uiCache = new Map();
test('client signup offers recovery and the recovery page does not repeat email/password registration', async () => {
  const dependencies = { ...uiDependencies,
    '@/lib/auth': { requireIdentity: async () => ({ supabase: {}, user: { id: 'unfinished-client', user_metadata: { full_name: 'Client fixture' } } }) },
    '@/lib/marketplace/account': { accountRecord: async () => undefined },
    '@/components/action-form': { ActionForm: ({ children }) => React.createElement('form', null, children) },
    './actions': {},
  };
  const { default: Signup } = load('src/app/cadastro/cliente/page.tsx', dependencies);
  const initial = renderToStaticMarkup(await Signup({ searchParams: Promise.resolve({}) }));
  assert.ok(initial.includes('/cadastro/cliente?completar=1')); assert.ok(initial.includes('name="email"')); assert.ok(initial.includes('name="budget"'));
  const recovery = renderToStaticMarkup(await Signup({ searchParams: Promise.resolve({ completar: '1' }) }));
  assert.ok(recovery.includes('Client fixture')); assert.ok(recovery.includes('name="budget"'));
  assert.ok(!recovery.includes('name="email"')); assert.ok(!recovery.includes('name="password"'));
});

test('provider cards show only real supplied price/availability, carry region and never invent reviews', () => {
  const { ProviderCard, ProviderFilters } = load('src/components/marketplace/providers.tsx', uiDependencies, uiCache);
  const html = renderToStaticMarkup(React.createElement(ProviderCard, { provider, urls: new Map(), search: { city: 'Palmital', state: 'SP' } }));
  assert.ok(html.includes(provider.professional_name)); assert.ok(html.includes('city=Palmital')); assert.ok(html.includes('R$'));
  assert.ok(!/avaliações|estrelas|Disponibilidade declarada/.test(html));
  const unknown = renderToStaticMarkup(React.createElement(ProviderCard, { provider: { ...provider, starting_price: null }, urls: new Map() }));
  assert.ok(unknown.includes('Valor sob consulta')); assert.ok(!unknown.includes('R$'));
  const filters = renderToStaticMarkup(React.createElement(ProviderFilters, { search: { budget: 'off' }, city: 'Assis', state: 'SP' }));
  assert.ok(filters.includes('role="switch"')); assert.ok(filters.includes('name="budget" value="off"')); assert.ok(!filters.includes('checked=""'));
});

test('partners link to stored provider identifiers; expenses distinguish paid and reported amounts', () => {
  const { PartnerList } = load('src/components/marketplace/provider-profile.tsx', uiDependencies, uiCache);
  const { ExpenseSummary, ContractCard } = load('src/components/marketplace/contracts.tsx', uiDependencies, uiCache);
  const partner = renderToStaticMarkup(React.createElement(PartnerList, { partners: [provider], urls: new Map() }));
  assert.ok(partner.includes(`/cliente/profissionais/${provider.id}`));
  const expenses = renderToStaticMarkup(React.createElement(ExpenseSummary, { summary: { budget: 2000, contracted: 1200, paid: 200, due: 1000, remaining: 800 } }));
  assert.ok(expenses.includes('Orçamento disponível')); assert.ok(expenses.includes('800,00'));
  const detail = renderToStaticMarkup(React.createElement(ContractCard, { contract, client: false, base: '/profissional/contratos' }));
  assert.ok(detail.includes(`/profissional/contratos/${contract.id}`)); assert.ok(detail.includes('Aguardando confirmação'));
  assert.ok(detail.includes('1.000,00'));
});

export function renderMarketplacePreview(kind = 'listing') {
  previewPath=kind==="chat"?"/cliente/conversas/conversation-fixture":kind==="profile"?"/cliente/profissionais/provider-fixture":kind==="expenses"?"/cliente/gastos":"/cliente/fotografos";
  const { PortalShell } = load('src/components/marketplace/portal-shell.tsx', uiDependencies, uiCache);
  const { ProviderGrid, ProviderFilters, PortalHeading } = load('src/components/marketplace/providers.tsx', uiDependencies, uiCache);
  const { PartnerList, Portfolio } = load('src/components/marketplace/provider-profile.tsx', uiDependencies, uiCache);
  const { ChatWindow } = load('src/components/marketplace/chat-window.tsx', uiDependencies, uiCache);
  const { ExpenseSummary, ContractCard } = load('src/components/marketplace/contracts.tsx', uiDependencies, uiCache);
  let content;
  if (kind === 'chat') content = React.createElement(ChatWindow, { id: 'conversation-fixture', userId: 'user-fixture', name: provider.company_name, initial: [{ id: 'message-fixture', sender_user_id: 'user-fixture', content: 'Mensagem de teste para validar o layout responsivo.', created_at: '2026-10-07T12:00:00Z', read_at: null }] });
  else if (kind === 'expenses') content = React.createElement(React.Fragment, null, React.createElement(ExpenseSummary, { summary: { budget: 2000, contracted: 1200, paid: 200, due: 1000, remaining: 800 } }), React.createElement(ContractCard, { contract }));
  else if (kind === 'profile') content = React.createElement('div', { className: 'market_detail' }, React.createElement(PartnerList, { partners: [provider], urls: new Map() }), React.createElement('section', { className: 'market_card' }, React.createElement('header', { className: 'market_identity' }, React.createElement('span', { className: 'market_providerAvatar' }, 'P'), React.createElement('div', null, React.createElement('h1', null, provider.professional_name), React.createElement('p', null, provider.company_name))), React.createElement('p', { className: 'market_muted' }, 'Apresentação de teste do profissional e suas regiões de atendimento.'), React.createElement('button', { className: 'market_button' }, 'Chamar para conversa'), React.createElement('h2', null, 'Portfólio'), React.createElement(Portfolio, { rows: [], urls: new Map() })));
  else content = React.createElement(React.Fragment, null, React.createElement(PortalHeading, { title: 'Fotógrafos disponíveis', description: 'Encontre profissionais para registrar cada detalhe do seu evento.' }), React.createElement(ProviderFilters, { search: {}, city: 'Assis', state: 'SP' }), React.createElement(ProviderGrid, { rows: [provider, { ...provider, id: provider.id.replace(/1$/, '2'), starting_price: null }, { ...provider, id: provider.id.replace(/1$/, '3'), availability: 'available' }], urls: new Map() }));
  return renderToStaticMarkup(React.createElement(PortalShell, { name: 'Cliente de teste', city: 'Assis', state: 'SP' }, content));
}
