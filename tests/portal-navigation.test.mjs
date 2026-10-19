import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryLoader } from '../scripts/category-preview.mjs';
import { portalMarkup } from '../scripts/portal-hydration-fixture.mjs';

const { isActivePortalRoute, portalMenu } = categoryLoader()('src/lib/marketplace/portal-navigation.ts');
export const portalCases = [
  ['/cliente', 'Início'], ['/cliente/', 'Início'],
  ['/cliente/explorar', 'Explorar'], ['/cliente/explorar/fotografos', 'Explorar'],
  ['/cliente/fotografos', 'Explorar'], ['/cliente/categoria-futura', 'Explorar'],
  ['/cliente/profissionais/profissional/solicitar-orcamento', 'Explorar'], ['/cliente/comparar', 'Explorar'],
  ['/cliente/conversas', 'Conversas'], ['/cliente/conversas/conversa', 'Conversas'],
  ['/cliente/planejamento', 'Planejamento'], ['/cliente/planejamento/evento', 'Planejamento'],
  ['/cliente/gastos', 'Gastos'], ['/cliente/gastos/contrato', 'Gastos'],
  ['/cliente/favoritos', 'Favoritos'], ['/cliente/configuracoes', 'Configurações'],
  ['/cliente/assistente', 'DecPro Assist'], ['/cliente/sites/evento/preview', 'Site do evento'],
  ['/cliente/propostas/proposta', 'Orçamentos e propostas'], ['/cliente/privacidade', 'Seus dados'],
];

test('each portal section and descendant selects exactly one item; home is exact', () => {
  for (const [path, expected] of portalCases) {
    const active = portalMenu.filter(([href]) => isActivePortalRoute(path, href));
    assert.equal(active.length, 1, path);
    assert.equal(active[0][1], expected, path);
  }
  for (const path of [null, '', '/profissional', '/clientefake', '/cliente/conversas-outro/inexistente']) {
    assert.equal(portalMenu.filter(([href]) => isActivePortalRoute(path, href)).length, 0, String(path));
  }
});

test('server markup is identical across different router snapshots, including region and chat', () => {
  const baseline = portalMarkup('/cliente');
  assert.ok(!baseline.includes('aria-current'));
  assert.ok(!baseline.includes('data-chat'));
  for (const [path] of portalCases) assert.equal(portalMarkup(path, 'city=Palmital&state=PR'), baseline, path);
});

test('sidebar retains generic sections and never adds a category-specific menu', () => {
  const labels = portalMenu.map(([, label]) => label);
  for (const label of ['Início', 'Explorar', 'Planejamento', 'Conversas', 'Favoritos', 'Gastos', 'Configurações']) assert.ok(labels.includes(label));
  for (const label of ['Decoradoras', 'Fotógrafos', 'Filmmakers', 'Floriculturas']) assert.ok(!labels.includes(label));
});

test('chat timestamps have identical SSR output in different machine timezones', () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = 'UTC';
    const baseline = portalMarkup('/cliente/conversas/conversa', '', true);
    assert.ok(baseline.includes('07/10/2026, 09:00:00'));
    for (const timezone of ['Asia/Tokyo', 'America/Los_Angeles', 'America/Sao_Paulo']) {
      process.env.TZ = timezone;
      assert.equal(portalMarkup('/cliente/conversas/conversa', '', true), baseline, timezone);
    }
  } finally {
    if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
  }
});
