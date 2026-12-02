import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { categoryLoader } from "../scripts/category-preview.mjs";

const stubs = {
  "@/components/landing/catalog-data": { loadLandingCatalog: async () => [] },
  "@/components/home/header": { HomeHeader: () => null },
  "@/components/landing/footer": { LandingFooter: () => null },
  "@/lib/public-data": { siteOrigin: () => "https://romam.test" },
};

test("supplier presentation only calls to the dedicated signup page", async () => {
  const page = categoryLoader(stubs)("src/app/para-fornecedores/page.tsx");
  const html = renderToStaticMarkup(await page.default());
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /id="aprovacao"/); assert.match(html, /href="\/para-fornecedores\/cadastro"/);
  assert.match(html, /Grátis no lançamento/); assert.match(html, /Nossa equipe analisa/);
  assert.match(html, /Prévia do perfil público/); assert.match(html, /Exemplo ilustrativo de um perfil publicado/);
  for (const text of ["Preço sob consulta", "Conversar com o profissional", "Solicitar orçamento", "Portfólio"]) assert.ok(html.includes(text), text);
  for (const photo of ["floral-arch", "bouquet", "floral-table"]) assert.ok(html.includes(`/images/providers-preview/${photo}.webp`), photo);
  assert.doesNotMatch(html, /Novo pedido de orçamento|Perfil verificado|\/images\/home\/cake\.webp/);
  assert.doesNotMatch(html, /<form\b|name="document_number"|Sou cliente/);
  assert.doesNotMatch(html, /\+\d{2,}|\d+ fornecedores cadastrados|estrelas/);
});

test("supplier signup has its own page with only provider fields and no client choice", async () => {
  const page = categoryLoader(stubs)("src/app/para-fornecedores/cadastro/page.tsx");
  const html = renderToStaticMarkup(await page.default());
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  for (const name of ["full_name", "email", "password", "confirm_password", "category_id", "name", "document_number", "phone"]) assert.ok(html.includes(`name="${name}"`), name);
  assert.match(html, /Enviar cadastro para análise/); assert.match(html, /Nossa equipe analisa os dados/);
  assert.doesNotMatch(html, /Sou cliente|account_choice/);
  assert.equal(page.metadata.robots.index, false);
});

test("home supplier band, header, footer and account choice point to the supplier page", () => {
  const { HomeForProfessionals } = categoryLoader()("src/components/home/sections.tsx");
  const html = renderToStaticMarkup(React.createElement(HomeForProfessionals));
  assert.match(html, /href="\/para-fornecedores\/cadastro"/); assert.match(html, /href="\/para-fornecedores"/);
  assert.match(html, /analisado pela nossa equipe/);
  for (const file of ["src/components/home/header.tsx", "src/components/landing/footer.tsx", "src/components/account-choice.tsx"]) assert.match(readFileSync(file, "utf8"), /\/para-fornecedores/, file);
  assert.match(readFileSync("src/app/cadastro/decoradora/page.tsx", "utf8"), /redirect\("\/para-fornecedores\/cadastro"\)/);
});
