import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { categoryLoader } from "../scripts/category-preview.mjs";

const catalog = JSON.parse(readFileSync("src/components/landing/catalog-snapshot.json", "utf8"));
const { categorySpecialties, resolveSpecialty, categoryImages } = categoryLoader()("src/components/landing/category-visuals.ts");

test("every active category is a specialty with its own public page; inactive ones are hidden", () => {
  const active = catalog.filter(category => category.active);
  const items = categorySpecialties([...catalog, { ...catalog[0], id: "hidden", slug: "inativa", active: false }]);
  assert.equal(items.length, active.length);
  for (const item of items) {
    assert.equal(item.image, `/images/${categoryImages[item.ids[0]]}.webp`, item.key);
    assert.ok(existsSync(`public${item.image}`), `${item.key} has a photo file`);
  }
});

test("specialty pages resolve home groups, category slugs and aliases", () => {
  assert.deepEqual(Array.from(resolveSpecialty("photography", catalog).ids).sort(), ["filmmaker", "photographer"]);
  assert.equal(resolveSpecialty("lugares", catalog).key, "chacaras-saloes");
  assert.equal(resolveSpecialty("seguranca", catalog)?.label, catalog.find(category => category.id === "security") ? "Segurança" : undefined);
  assert.equal(resolveSpecialty("nao-existe", catalog), null);
});
