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
function load(file, dependencies = {}, cache = new Map()) {
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  cache.set(file, exports);
  const code = ts.transpileModule(readFileSync(resolve(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, { exports, Date, Map, Set, URLSearchParams, Intl, process: { env: {} }, require(name) {
    if (name in dependencies) return dependencies[name];
    if (name.endsWith('.module.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => `market_${String(key)}` }) };
    if (name === 'next/form') return { __esModule: true, default: ({ children, ...props }) => React.createElement('form', { ...props, prefetch: undefined, scroll: undefined }, children) };
    if (name === 'next/link') return { __esModule: true, default: ({ children, ...props }) => React.createElement('a', { ...props, prefetch: undefined }, children) };
    if (name.startsWith('@/') || name.startsWith('.')) {
      const base = name.startsWith('@/') ? resolve(root, 'src', name.slice(2)) : resolve(root, dirname(file), name);
      const path = ['.ts', '.tsx'].map(extension => base + extension).find(existsSync);
      if (path) return load(path.slice(root.length + 1), dependencies, cache);
    }
    return nativeRequire(name);
  } }, { filename: file });
  return exports;
}

const id = '20000000-0000-4000-8000-000000000001';
const own = { id: '20000000-0000-4000-8000-000000000009' };
const baseProfile = { id, organization_id: 'org-1', professional_name: 'Profissional de teste', company_name: 'Empresa de teste com um nome muito longo para validar a quebra', category_id: 'photographer', description: 'Fotografia de eventos.', city: 'Assis', state: 'SP', starting_price: 1200, availability: 'available', avatar_path: null, cover_path: null, experience_years: 8, public_phone: false, public_whatsapp: true, opening_hours: 'Seg 08:00-18:00; Ter 08:00-18:00; Qua 08:00-18:00; Qui 08:00-18:00; Sex 08:00-18:00; Sáb 09:00-12:00' };
const trust = { rating: 4.5, review_count: 2, distribution: { 5: 1, 4: 1 }, verified: true, document_verified: false, email_verified: true, phone_verified: false, verification_status: 'verified', completed_events: 0, response_sample: 0, response_rate: null, response_hours: null };

function supabase(profile) {
  const results = {
    provider_profiles: { data: profile, error: null },
    provider_portfolio: { data: [{ id: 'img-1', image_path: 'a.optimized.webp', caption: 'Mesa posta' }, { id: 'img-2', image_path: 'b.optimized.webp', caption: null }], error: null, count: 2 },
    provider_service_areas: { data: [{ city: 'Palmital', state: 'SP' }], error: null },
    provider_categories: { data: { name: 'Fotografia', display_name: 'Fotógrafos' }, error: null },
    client_favorites: { data: null, error: null },
  };
  return { from(table) { const chain = new Proxy({}, { get(_t, key) { if (key === 'then') return resolve => resolve(results[table]); return () => chain; } }); return chain; } };
}

function render({ audience = 'client', profile = baseProfile, trustData = trust, search = { city: 'Assis' } } = {}) {
  const client = { supabase: supabase(profile), user: { id: 'client-1' }, profile: { event_date: null } };
  const rpcResults = {
    decpro_provider_contact: { whatsapp: '18999990000', phone: null },
    decpro_provider_trust: trustData,
    decpro_provider_reviews_page: { total: 2, rows: [] },
    decpro_provider_presentation: { team_about: null, website: null, commercial_email: null, public_address: null },
    decpro_partnerships_page: { total: 0, rows: [] },
  };
  const deps = {
    'next/navigation': { notFound: () => { throw new Error('NOT_FOUND'); } },
    '@/lib/marketplace/provider-access': { providerIdentity: async () => ({ ...client, organization: null }) },
    '@/lib/marketplace/managed-provider': { managedProvider: async () => ({ provider: own }) },
    '@/app/partnership-actions': { requestPartnership: async () => ({}) },
    '@/app/provider-actions': { startProfessionalConversation: async () => ({}) },
    '@/app/cliente/actions': { favorite: async () => ({}), startConversation: async () => ({}) },
    '@/app/trust-actions': {},
    '@/lib/growth/links': { whatsappLink: phone => phone ? `https://wa.me/55${phone}` : null },
    '@/lib/workspace/images': { thumbnailPath: path => path.replace('.optimized.webp', '.thumb.webp') },
    '@/components/action-form': { ActionForm: ({ children, submitLabel }) => React.createElement('form', null, children, React.createElement('button', { className: 'primary-button' }, submitLabel)) },
    './providers': { PortalPager: () => null },
    '@/lib/marketplace/data': {
      clientIdentity: async () => client, rpc: async (_s, name) => rpcResults[name], page: search => Number(search.page) || 1,
      text: (search, key) => typeof search[key] === 'string' ? search[key] : '', money: n => `R$ ${n}`, date: value => value || '—',
      images: async (_s, paths) => new Map(paths.filter(Boolean).map(path => path.replace('.optimized.webp', '.thumb.webp')).map(path => [path, `https://img.test/${path}`])),
    },
  };
  const mod = load('src/components/marketplace/provider-profile.tsx', deps);
  return mod.ProviderProfile({ id: profile.id, search, audience }).then(node => ({ html: renderToStaticMarkup(node), mod }));
}

test('client profile groups breadcrumb, hero, actions, summary, gallery and reviews without inventing data', async () => {
  const { html } = await render();
  assert.match(html, /<nav aria-label="Trilha"[^>]*><ol><li><a href="\/especialidades\?city=Assis">Especialidades<\/a><\/li>/);
  assert.ok(html.includes('aria-current="page"'));
  assert.ok(html.includes('Fotógrafos') && html.includes('Assis, SP'));
  assert.ok(html.includes('Perfil verificado'));
  for (const label of ['Solicitar orçamento', 'Conversar', 'Favoritar', 'WhatsApp']) assert.ok(html.includes(label), label);
  assert.ok(html.includes('href="/cliente/profissionais/' + id + '/solicitar-orcamento"'));
  assert.ok(html.includes('A partir de') && html.includes('R$ 1200'));
  assert.ok(html.includes('Seg a Sex: 08:00 às 18:00') && html.includes('Sáb: 09:00 às 12:00'));
  assert.ok(html.includes('>Disponível<'));
  assert.ok(html.includes('name="event_date"') && html.includes('Consultar disponibilidade'));
  assert.ok(html.includes('Palmital, SP'));
  assert.ok(html.includes('aria-haspopup="dialog"') && html.includes('<dialog'));
  assert.ok(html.includes('https://img.test/a.thumb.webp'));
  assert.ok(html.includes('Distribuição das notas'));
  assert.ok(!html.includes('Fazer parceria'));
});

test('legacy "limited" availability is neutral and unverified profiles show no badge', async () => {
  const { html } = await render({ profile: { ...baseProfile, availability: 'limited' }, trustData: { ...trust, verified: false } });
  assert.ok(!html.includes('Agenda limitada'));
  assert.ok(!html.includes('Disponibilidade declarada'));
  assert.ok(!html.includes('Perfil verificado'));
});

test('professional audience keeps peer actions and shows own-profile preview as a status banner', async () => {
  const peer = await render({ audience: 'professional' });
  assert.ok(peer.html.includes('Fazer parceria') && peer.html.includes('Conversar'));
  assert.ok(!peer.html.includes('Solicitar orçamento') && !peer.html.includes('Favoritar'));
  assert.ok(peer.html.includes('href="/profissional/navegar?city=Assis"'));
  const preview = await render({ audience: 'professional', profile: { ...baseProfile, id: own.id } });
  assert.match(preview.html, /<p role="status"[^>]*>Prévia do seu perfil/);
  assert.ok(!preview.html.includes('Fazer parceria'));
});

test('opening hours summary keeps unknown formats as saved text', async () => {
  const { mod } = await render();
  assert.deepEqual([...mod.openingHoursSummary('Seg 08:00-12:00, 14:00-18:00; Qua 08:00-12:00, 14:00-18:00')], ['Seg: 08:00 às 12:00 e 14:00 às 18:00', 'Qua: 08:00 às 12:00 e 14:00 às 18:00']);
  assert.deepEqual([...mod.openingHoursSummary('Atendimento com hora marcada')], ['Atendimento com hora marcada']);
  assert.deepEqual([...mod.openingHoursSummary(null)], []);
  assert.equal(mod.declaredAvailability('limited'), null);
});

test('chat bubbles identify own and other side for assistive technology', () => {
  const { ChatWindow } = load('src/components/marketplace/chat-window.tsx', {
    'next/navigation': { usePathname: () => '/cliente/conversas/x', useRouter: () => ({ replace() {} }) },
    '@/lib/supabase/browser': {}, '@/app/conversation-actions': {},
  });
  const html = renderToStaticMarkup(React.createElement(ChatWindow, { id: 'c', userId: 'me', name: 'Empresa', initial: [
    { id: '1', sender_user_id: 'me', content: 'Olá', created_at: '2026-10-07T12:00:00Z', read_at: '2026-10-07T12:01:00Z' },
    { id: '2', sender_user_id: 'other', content: 'Oi', created_at: '2026-10-07T12:02:00Z', read_at: null },
  ] }));
  assert.match(html, /data-own="true"><span class="sr-only">Você: <\/span>Olá/);
  assert.match(html, /data-own="false"><span class="sr-only">Empresa: <\/span>Oi/);
  assert.ok(html.includes(' · Lida'));
});
