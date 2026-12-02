import {readFileSync,existsSync} from '../scripts/source-files.mjs';
import { test } from "node:test";
import assert from "node:assert/strict";

import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
const nativeRequire = createRequire(import.meta.url);
function load(file, dependencies = {}) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(new URL("../" + file, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, FormData, File, Date, crypto, Uint8Array, TextDecoder, require(name) {
    if (name === "server-only") return {};
      if (name === "@/lib/registration-fields") return load("src/lib/registration-fields.ts", {});
    if (name in dependencies) return dependencies[name];
    if (name === "./catalog" || name === "@/lib/workspace/catalog") return catalog;
    if (name === "@/lib/workspace/validation") return validation;
    if (name === "@/lib/workspace/pagination") return load("src/lib/workspace/pagination.ts");
    if (name === "@/lib/organization-input") return load("src/lib/organization-input.ts");
    if (name === "@/lib/marketplace/profile-options") return load("src/lib/marketplace/profile-options.ts");
    if (name === "@/lib/workspace/images") return load("src/lib/workspace/images.ts");
    return nativeRequire(name);
  } }, { filename: file });
  return exports;
}
const catalog = load("src/lib/workspace/catalog.ts");
const validation = load("src/lib/workspace/validation.ts");
const tenant = "10000000-0000-4000-8000-000000000001", own = "30000000-0000-4000-8000-000000000001", foreign = "30000000-0000-4000-8000-000000000002";
const form = fields => { const data = new FormData(); for (const [key, value] of Object.entries(fields)) data.set(key, String(value)); return data; };
function redirect(path) { throw new Error("REDIRECT:" + path); }

test("operational guard accepts active only and preserves session/onboarding/status routing", async () => {
  for (const status of [null, "pending", "blocked", "active", "unknown"]) {
    const access = load("src/lib/workspace/access.ts", { "next/navigation": { redirect }, "@/lib/auth": { getWorkspace: async () => ({ organization: status ? { id: tenant, status } : null }), workspacePath: org => !org ? "/onboarding" : org.status === "active" ? "/dashboard" : org.status === "pending" ? "/aguardando-liberacao" : "/acesso-bloqueado" } });
    if (status === "active") assert.equal((await access.requireActiveWorkspace()).organization.id, tenant);
    else await assert.rejects(access.requireActiveWorkspace(), /REDIRECT/);
  }
  const noSession = load("src/lib/workspace/access.ts", { "next/navigation": { redirect }, "@/lib/auth": { getWorkspace: async () => redirect("/entrar") } });
  await assert.rejects(noSession.requireActiveWorkspace(), /REDIRECT:\/entrar/);
});
test("record validation rejects invalid amounts, dates, statuses and forged relations", () => {
  const event = { client_id: own, name: "Wedding", principal_name: "Couple", event_type: "Casamento", event_date: "2027-10-17", venue: "Venue", status: "confirmado" };
  assert.equal(validation.validateRecord("events", form(event)).client_id, own);
  assert.throws(() => validation.validateRecord("events", form({ ...event, client_id: "injected" })), /registro válido/);
  assert.throws(() => validation.validateRecord("events", form({ ...event, event_date: "2027-02-30" })), /data válida/);
  assert.throws(() => validation.validateRecord("events", form({ ...event, status: "active" })), /opção válida/);
  assert.throws(() => validation.validateRecord("events", form({ ...event, expected_budget: "NaN" })), /valor inválido/);
  assert.throws(() => validation.validateRecord("inventory_items", form({ name: "Vase", category: "Decor", total_quantity: 1.5, rental_price: 20, status: "ativo" })), /valor inválido/);
  assert.equal(validation.validDate("2028-02-29"), true);
  assert.equal(validation.validDate("2027-99-99"), false);
  assert.equal(validation.validDate("0000-01-01"), false);
});
test("availability computes inclusive simultaneous peak for period queries", () => {
  const reservations = [{ start_date: "2027-10-01", end_date: "2027-10-02", quantity: 8 }, { start_date: "2027-10-04", end_date: "2027-10-05", quantity: 8 }, { start_date: "2027-10-02", end_date: "2027-10-04", quantity: 3 }];
  assert.equal(validation.reservedPeak(reservations, "2027-10-01", "2027-10-05"), 11);
  assert.equal(validation.reservedPeak(reservations, "2027-10-03", "2027-10-03"), 3);
  assert.equal(validation.reservedPeak(reservations, "2027-11-01", "2027-11-10"), 0);
});
test("financial payment validation requires a payment date and clears dates when reopened", () => {
  const transaction = { kind: "receita", description: "Deposit", amount: 100, due_date: "2027-01-01", status: "pago", category: "Eventos" };
  assert.throws(() => validation.validateRecord("transactions", form(transaction)), /data de pagamento/);
  assert.equal(validation.validateRecord("transactions", form({ ...transaction, paid_on: "2027-01-01" })).paid_on, "2027-01-01");
  assert.equal(validation.validateRecord("transactions", form({ ...transaction, status: "pendente", paid_on: "2027-01-01" })).paid_on, null);
});
function actionHarness() {
  const calls = [], records = { clients: [{ id: own, organization_id: tenant, full_name: "Original" }], events: [{ id: own, organization_id: tenant }] };
  const supabase = { from(table) {
    let method = "read", values, filters = [];
    const query = {
      select() { return query; }, eq(key, value) { filters.push([key, value]); return query; },
      update(value) { method = "update"; values = value; return query; }, insert(value) { method = "insert"; values = value; return query; }, delete() { method = "delete"; return query; },
      async maybeSingle() { calls.push({ table, method, values, filters }); return { data: records[table]?.find(row => filters.every(([key,value]) => row[key] === value)) || null, error: null }; },
      async single() { calls.push({ table, method, values, filters }); return { data: { id: own }, error: null }; },
    }; return query;
  } };
  const actions = load("src/app/workspace-actions.ts", { "next/cache": { revalidatePath() {} }, "@/lib/workspace/access": { requireActiveWorkspace: async () => ({ organization: { id: tenant }, supabase }) } });
  return { actions, calls };
}
test("client create/update/delete actions scope every write and require deletion confirmation", async () => {
  const { actions, calls } = actionHarness();
  assert.ok((await actions.saveRecord({}, form({ resource: "clients", full_name: "New", phone: "11999999999", organization_id: foreign }))).success);
  assert.equal(calls.at(-1).values.organization_id, tenant);
  assert.ok((await actions.saveRecord({}, form({ resource: "clients", id: own, full_name: "Edited", phone: "11999999999" }))).success);
  assert.ok(calls.at(-1).filters.some(([key,value]) => key === "organization_id" && value === tenant));
  const count = calls.length;
  assert.ok((await actions.deleteRecord({}, form({ resource: "clients", id: own }))).error);
  assert.equal(calls.length, count);
  assert.ok((await actions.deleteRecord({}, form({ resource: "clients", id: own, confirm: "yes" }))).success);
  assert.ok(calls.at(-1).filters.some(([key,value]) => key === "organization_id" && value === tenant));
});
test("actions refuse forged record IDs and cross-tenant relations before any mutation", async () => {
  const { actions, calls } = actionHarness();
  assert.ok((await actions.saveRecord({}, form({ resource: "clients", id: foreign, full_name: "Attack", phone: "11999999999" }))).error);
  assert.ok((await actions.saveRecord({}, form({ resource: "events", client_id: foreign, name: "Attack", principal_name: "Attack", event_type: "Wedding", event_date: "2027-10-17", venue: "Place", status: "confirmado" }))).error);
  assert.ok(calls.every(call => call.method === "read"));
  assert.ok((await actions.saveRecord({}, form({ resource: "organizations", status: "active" }))).error);
});
test("image upload input cannot inject another organization's storage path", async () => {
  const { actions, calls } = actionHarness();
  const state = await actions.saveRecord({}, form({ resource: "events", client_id: own, name: "Wedding", principal_name: "Couple", event_type: "Wedding", event_date: "2027-10-17", venue: "Venue", status: "confirmado", cover_path: foreign + "/secret.webp" }));
  assert.ok(state.success); assert.equal(calls.at(-1).values.cover_path, undefined);
});
test("workspace image upload cleans up both paths after a partial transport failure", async () => {
  const attempted = [], removed = [];
  let thumbnailFinished = false;
  const storage = {
    async upload(path) {
      attempted.push(path);
      if (path.endsWith(".optimized.webp")) throw new Error("Upload transport failed");
      await new Promise(resolve => setImmediate(resolve));
      thumbnailFinished = true;
      return { error: null };
    },
    async remove(paths) {
      assert.equal(thumbnailFinished, true);
      removed.push(...paths);
      return { error: null };
    },
  };
  const thumbnailPath = path => path.replace(".optimized.webp", ".thumb.webp");
  const actions = load("src/app/workspace-actions.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/workspace/access": { requireActiveWorkspace: async () => ({
      organization: { id: tenant },
      supabase: {
        rpc: async () => ({ data: true, error: null }),
        storage: { from: () => storage },
        from() { assert.fail("A partial upload must never write a record"); },
      },
    }) },
    "@/lib/workspace/images": {
      optimizeImage: async bytes => ({ original: bytes, thumbnail: bytes }),
      thumbnailPath,
      assetPaths: path => [path, thumbnailPath(path)],
    },
  });
  const payload = form({ resource: "inventory_items", name: "Fixture", category: "Fixture", total_quantity: 1, rental_price: 0, status: "ativo" });
  payload.set("image_path", new File([Uint8Array.of(255, 216, 255)], "photo.jpg", { type: "image/jpeg" }));
  assert.ok((await actions.saveRecord({}, payload)).error);
  assert.equal(attempted.length, 2);
  assert.deepEqual(removed, attempted);
});
test("every sidebar destination has a real protected page and proxy coverage", () => {
  const sidebar = readFileSync(new URL("../src/lib/portal-navigation.ts",import.meta.url),"utf8"), proxy = readFileSync(new URL("../src/proxy.ts",import.meta.url),"utf8");
  for (const route of ["dashboard","clientes","eventos","acervo","fornecedores","orcamentos","financeiro","calendario","configuracoes"]) {
    assert.ok(sidebar.includes("/" + route)); assert.ok(proxy.includes("/" + route));
    assert.ok(existsSync(new URL(`../src/app/${route}/page.tsx`,import.meta.url)));
  }
  assert.ok(!sidebar.includes('href="#"')); assert.ok(!sidebar.includes('aria-disabled="true"'));
});
test("supplier WhatsApp normalizes Brazilian numbers including DDD 55 without adding private fields", () => {
  assert.equal(catalog.supplierWhatsappUrl("(55) 99999-9999"), "https://wa.me/5555999999999");
  assert.equal(catalog.supplierWhatsappUrl("+55 11 99999-9999"), "https://wa.me/5511999999999");
  assert.equal(catalog.supplierWhatsappUrl("123"), null);
  const url = catalog.supplierWhatsappUrl("11999999999", "Orçamento de flores"); assert.ok(decodeURIComponent(url).includes("Orçamento de flores"));
});
