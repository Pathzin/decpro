import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryLoader } from '../scripts/category-preview.mjs';

const load = categoryLoader(), cap = load('src/lib/category-capabilities.ts'), arch = load('src/lib/panel-archetypes.ts'), nav = load('src/lib/portal-navigation.ts');
const categories = Object.keys(cap.categoryDefinitions);
const labels = (role, id) => nav.getNavigationForRole(role, cap.getCategoryCapabilities(id)).map(item => item.label);

test('each of the 21 categories maps to one archetype', () => {
  assert.equal(categories.length, 21);
  assert.deepEqual(Object.keys(arch.categoryArchetype).sort(), [...categories].sort());
  assert.equal(arch.archetypeOf('ceremonial'), 'planning');
  assert.equal(arch.archetypeOf('furniture_rental'), 'rental');
  assert.equal(arch.archetypeOf('makeup'), 'beauty');
  assert.equal(arch.archetypeOf('desconhecida'), 'other');
});

test('menu follows the archetype without bypassing capabilities', () => {
  for (const id of categories) {
    for (const role of ['workspace', 'provider']) {
      const menu = labels(role, id), planning = arch.archetypeOf(id) === 'planning';
      // Every provider reaches the shared planning route, under one label only.
      assert.equal(menu.filter(label => /Planejamento global|Eventos e planejamento|Eventos dos clientes/.test(label)).length, 1, `${role}:${id}`);
      assert.equal(menu.includes('Eventos dos clientes'), !planning, `${role}:${id}`);
    }
    const menu = labels('workspace', id), solo = ['beauty', 'other'].includes(arch.archetypeOf(id));
    assert.equal(menu.includes('Comercial e clientes'), !solo, id);
    assert.ok(menu.includes('Orçamentos'), id);
    assert.equal(menu.includes('Estoque e reservas'), cap.hasCapability(cap.getCategoryCapabilities(id), 'inventory'), id);
  }
});
