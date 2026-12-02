import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { categoryLoader } from "../scripts/category-preview.mjs";

test("the home overview leads to each detailed step and the professional signup", () => {
  const { HomeSteps } = categoryLoader()("src/components/home/how-it-works.tsx");
  const html = renderToStaticMarkup(React.createElement(HomeSteps));
  assert.match(html, /id="como-funciona"/);
  assert.match(html, /<ol[\s>]/);
  assert.equal((html.match(/<h3[\s>]/g) || []).length, 4);
  for (const text of ["Sou cliente", "Continuar", "propostas", "orçamento", "convidados", "mesas", "site do evento"]) assert.ok(html.includes(text), text);
  assert.match(html, /href="\/como-funciona"/);
  for (let step = 1; step <= 4; step++) assert.ok(html.includes(`href="/como-funciona#passo-${step}"`));
  assert.match(html, /href="\/para-fornecedores"/);
  assert.doesNotMatch(html, /Assist|pagamento automático|cartão de crédito/i);
});

test("the public guide explains actual account choices and keeps acceptance separate from payment", () => {
  const { HowItWorksGuide } = categoryLoader()("src/components/home/how-it-works.tsx");
  const html = renderToStaticMarkup(React.createElement(HowItWorksGuide));
  for (let step = 1; step <= 4; step++) assert.ok(html.includes(`id="passo-${step}"`));
  for (const text of ["Sou cliente", "Sou profissional", "Continuar", "confirmação de senha", "não realiza um pagamento", "convidados", "mesas"]) assert.ok(html.includes(text), text);
  for (const route of ["/cadastro/cliente", "/para-fornecedores", "/entrar"]) assert.ok(html.includes(`href="${route}"`));
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
});

test("the public home removes the inspiration section and navigation destinations", async () => {
  const { readFileSync } = await import('node:fs');
  const load = categoryLoader();
  const { HomeHeader } = load('src/components/home/header.tsx');
  const { LandingFooter } = load('src/components/landing/footer.tsx');
  const html = renderToStaticMarkup(React.createElement(React.Fragment, null,
    React.createElement(HomeHeader, { categories: [] }), React.createElement(LandingFooter)));
  assert.doesNotMatch(html, /inspiracao|Inspiração/);
  for (const path of ['src/app/page.tsx', 'src/components/home/sections.tsx', 'src/components/landing/sections.tsx', 'src/components/landing/showcase.tsx', 'src/components/landing/client-resources.tsx']) {
    assert.doesNotMatch(readFileSync(path, 'utf8'), /HomeInspiration|(?:href|id)="[^\"]*inspiracao/, path);
  }
  assert.match(html, /href="\/como-funciona"/);
  assert.match(html, /href="\/#categorias"/);
});
