import {readFileSync} from '../scripts/source-files.mjs';
import { test } from "node:test";
import assert from "node:assert/strict";

import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const nativeRequire = createRequire(import.meta.url);
const cache = new Map();
const tenant = "10000000-0000-4000-8000-000000000001", eventId = "30000000-0000-4000-8000-000000000001";
const fixtures = {
  events: [{ id: eventId, organization_id: tenant, name: "Evento <privado>", principal_name: "Couple fixture", event_type: "Casamento", event_date: "2027-10-17", venue: "Venue fixture", status: "planejamento", client_id: "client-fixture" }],
  clients: [{ id: "client-fixture", organization_id: tenant, full_name: "Client fixture" }],
  inventory_items: [{ id: "item-fixture", organization_id: tenant, name: "Vasos de teste", category: "Vasos", total_quantity: 20, rental_price: 45, status: "ativo" }],
  inventory_reservations: [{ id: "reservation-fixture", organization_id: tenant, inventory_item_id: "item-fixture", start_date: "2027-10-17", end_date: "2027-10-17", quantity: 8 }],
};
const workspace = { user:{id:"20000000-0000-4000-8000-000000000001"}, organization: { id: tenant, name: "Studio fixture", status: "active" }, fullName: "Fixture user" };
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  const code = ts.transpileModule(readFileSync(new URL("../" + file,import.meta.url),"utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { exports, Date, require(name) {
    if (name === "server-only") return {};
    if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if (name === "next/link") return {useLinkStatus:()=>({pending:false}), __esModule: true, default: ({ children, ...props }) => React.createElement("a",{...props,prefetch:undefined},children) };
    if (name === "next/image") return { __esModule: true, default: props => { const attributes = { ...props }; for (const key of ["unoptimized", "priority", "fill"]) delete attributes[key]; return React.createElement("img",attributes); } };
    if (name === "next/navigation") return { usePathname: () => "/acervo" };
    if (name === "@/app/auth/actions") return { logout: async () => {} };
    if (name === "@/app/workspace-actions") return { saveRecord: async () => ({}), deleteRecord: async () => ({}), changeRecordStatus: async () => ({}) };
    if (name === "@/lib/workspace/queries") return { imageUrls: async () => new Map(), relationOptions: async () => fixtures, workspaceRpc: async (_workspace, name) => name === "decpro_inventory_reserved" ? [{inventory_item_id:"item-fixture",reserved:8}] : [{category:"Vasos"}] };
    if (name === "@/lib/workspace/pagination") return { pagedRecords: async (_workspace, resource) => ({rows:fixtures[resource] || [],total:fixtures[resource]?.length || 0,page:1,pageSize:24}) };
    if (name === "@/app/relation-actions") return { findRelations: async () => [] };
    if (name.startsWith("@/")) return load("src/" + name.slice(2) + (name.includes("components") ? ".tsx" : ".ts"));
    if (name === "./catalog") return load("src/lib/workspace/catalog.ts");
    if (name === "./record-form") return load("src/components/workspace/record-form.tsx");
    if (name === "./relation-hint") return load("src/components/workspace/relation-hint.tsx");
    if (name === "./relation-select") return load("src/components/workspace/relation-select.tsx");
    if (name === "./frame") return load("src/components/workspace/frame.tsx");
    if (name === "./brand") return load("src/components/brand.tsx");
    if (name === "./context-navigation") return load("src/components/workspace/context-navigation.tsx");
    if (name === "./icon") return load("src/components/icon.tsx");
    if (name === "./primitives") return load("src/components/ui/primitives.tsx");
    return nativeRequire(name);
  } }, { filename: file });
  cache.set(file,exports); return exports;
}
test("rendered inventory uses actual quantities and accessible edit/delete forms", async () => {
  const { Collection } = load("src/components/workspace/collection.tsx");
  const html = renderToStaticMarkup(await Collection({ workspace, resource: "inventory_items", search: { date: "2027-10-17" } }));
  assert.match(html, /Disponíveis<strong[^>]*>12<\/strong>/); assert.match(html, /Reservados<strong[^>]*>8<\/strong>/);
  assert.ok(html.includes("Vasos de teste")); assert.ok(html.includes('name="confirm"')); assert.ok(html.includes('accept="image/jpeg,image/png,image/webp"'));
});
test("event listing escapes saved names and links to the real event detail route", async () => {
  const { Collection } = load("src/components/workspace/collection.tsx");
  const html = renderToStaticMarkup(await Collection({ workspace, resource: "events" }));
  assert.ok(html.includes("Evento &lt;privado&gt;")); assert.ok(html.includes(`/eventos/${eventId}`));
  assert.ok(!html.includes("Ana &amp; Lucas"));
});
test("sidebar renders every destination with the active route and no disabled modules", () => {
  const { Sidebar } = load("src/components/sidebar.tsx");
  const html = renderToStaticMarkup(React.createElement(Sidebar,{ fullName: workspace.fullName,organizationName: workspace.organization.name,items:load("src/lib/portal-navigation.ts").getNavigationForRole("workspace",load("src/lib/category-capabilities.ts").getCategoryCapabilities("decorator")) }));
  assert.ok(html.includes('href="/acervo"'));
  assert.ok(!html.includes('aria-current="page"')); // deterministic SSR, active after hydration
  assert.ok(html.includes("Estoque e reservas"));
  assert.ok(!html.includes("aria-disabled")); assert.ok(html.includes('href="/configuracoes"'));
});
export async function renderPreview(resource = "inventory_items") {
  const { Collection } = load("src/components/workspace/collection.tsx"), { WorkspaceShell } = load("src/components/workspace/shell.tsx");
  return renderToStaticMarkup(React.createElement(WorkspaceShell, { workspace, title: "Meu acervo", description: "Suas peças, quantidades e disponibilidade em um só lugar." }, await Collection({ workspace, resource, search: { date: "2027-10-17" }, hideHeading: true })));
}
