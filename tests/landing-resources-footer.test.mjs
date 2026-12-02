import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { categoryLoader } from '../scripts/category-preview.mjs';

const categories = JSON.parse(readFileSync('src/components/landing/catalog-snapshot.json', 'utf8'));
const load = categoryLoader();

test('new resources render five real tools in reference order, with Convidados and no fake provider claims', () => {
  const { ClientResources, resourceShortcuts } = load('src/components/landing/client-resources.tsx');
  assert.deepEqual(Array.from(resourceShortcuts, item => item.title), ['Portfólio', 'Convidados', 'Mesas', 'Site do evento', 'Controle de gastos']);
  const html = renderToStaticMarkup(React.createElement(ClientResources, { categories }));
  assert.match(html, /Planeje seu evento/);
  assert.match(html, /facilidade/);
  assert.equal((html.match(/<form/g) || []).length, 1);
  for (const item of resourceShortcuts) {
    const path = new URL(item.path, 'https://decpro.test');
    assert.ok(existsSync('src/app' + path.pathname + '/page.tsx'), item.path);
    // Public specialty pages link directly; client tools go through login.
    assert.ok(html.includes(item.path.startsWith('/especialidades') ? `href="${item.path}"` : encodeURIComponent(item.path)), item.path);
  }
  assert.doesNotMatch(html, /Contratados|Contratos|Rafael|Profissionais verificados|<button[^>]*aria-label=".*favorit/i);
  assert.doesNotMatch(html, /href="#"|<a\b[^>]*>(?:(?!<\/a>)[\s\S])*<a\b/);
  for (const path of ['/images/landing/garden-ceremony.webp', '/images/login-wedding.webp', '/images/landing/hero-bride.webp']) assert.ok(existsSync('public' + path));
});

test('resource search retains selected category and structured location from the landing query', () => {
  const { ResourceSearch } = load('src/components/landing/resource-search.tsx');
  const category = categories.find(item => item.id === 'photographer');
  const html = renderToStaticMarkup(React.createElement(ResourceSearch, { categories, initialCategory: category.slug, initialRegion: { city: 'Cândido Mota', state: 'SP' } }));
  assert.ok(html.includes(`value="${category.slug}" selected=""`));
  assert.match(html, /name="city"[^>]*value="Cândido Mota"/);
  assert.match(html, /<option selected="">SP<\/option>/);
  assert.match(html, /Encontrar profissionais/);
  assert.match(html, /action="\/buscar" method="get"/);
});

test('footer has only the confirmed Instagram/WhatsApp and working internal anchors/legal destinations', () => {
  const { LandingFooter } = load('src/components/landing/footer.tsx');
  const html = renderToStaticMarkup(React.createElement(LandingFooter));
  for (const href of ['/#categorias', '/como-funciona', '/privacidade', '/termos', 'https://www.instagram.com/danizin07._/', 'https://wa.me/5518996716753']) assert.ok(html.includes(`href="${href}"`), href);
  assert.equal((html.match(/target="_blank"/g) || []).length, 2);
  assert.equal((html.match(/rel="noopener noreferrer"/g) || []).length, 2);
  assert.doesNotMatch(html, /facebook|pinterest|youtube|href="#"/i);
  for (const path of ['privacidade', 'termos']) assert.ok(existsSync(`src/app/${path}/page.tsx`));
  const source = readFileSync('src/components/landing/sections.tsx', 'utf8') + readFileSync('src/components/landing/editorial.tsx', 'utf8');
  for (const id of ['categorias', 'como-funciona']) assert.ok(source.includes(`id="${id}"`));
});

test('event selection preserves Guests/Tables intent, while unknown tabs retain the original checklist flow', async () => {
  const link = ({ children, ...props }) => React.createElement('a', props, children);
  const { PlanningEvents } = categoryLoader({
    '@/lib/marketplace/data': { rpc: async () => ({ total: 1, rows: [{ id: 'event-fixture', name: 'Meu evento', event_date: '2030-01-01', summary: { progress: 25 } }] }), page: () => 1, date: value => value, text: (search, key) => search[key] || '' },
    '@/components/ui/intent-link': { IntentLink: link }, './planner': { Pager: () => null },
  })('src/components/planning/panels.tsx');
  for (const [tab, heading, suffix] of [['guests', 'Convidados', '?tab=guests'], ['tables', 'Mesas', '?tab=tables'], ['invalid', 'Planejamento', '']]) {
    const html = renderToStaticMarkup(await PlanningEvents({ supabase: {}, base: '/cliente/planejamento', search: { tab } }));
    assert.ok(html.includes(`>${heading}</h1>`));
    assert.ok(html.includes(`href="/cliente/planejamento/event-fixture${suffix}"`));
    assert.doesNotMatch(html, /\\u00|tab=invalid/);
  }
});
