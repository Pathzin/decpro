import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import vm from 'node:vm';
import ts from 'typescript';
import { categoryLoader } from '../scripts/category-preview.mjs';

const snapshot = JSON.parse(readFileSync('src/components/landing/catalog-snapshot.json', 'utf8'));
const load = categoryLoader({ './catalog-snapshot.json': snapshot });
const { landingDestination, landingAccess } = load('src/lib/landing-destination.ts');

test('landing login intentions accept only existing client routes and preserve marketplace filters', () => {
  for (const path of ['/cliente/explorar', '/cliente/explorar/fotografos?city=Assis&state=SP', '/cliente/planejamento', '/cliente/sites']) {
    assert.equal(landingDestination(path), path);
    assert.equal(new URL(landingAccess(path), 'https://decpro.test').searchParams.get('next'), path);
  }
  for (const path of ['https://evil.test', '//evil.test/cliente', '/\\evil.test', '/entrar?next=/cliente', '/daniel/olimbo@@/decpro22', '/auth/callback', '/cliente/inexistente', '/cliente/../admin', '\n/cliente', [' /cliente'], null]) assert.equal(landingDestination(path), null);
});

test('all resource destinations exist, are auth gated, and correspond to actual client tools', () => {
  const { clientResources } = load('src/components/landing/continuation.tsx');
  assert.equal(clientResources.length, 16);
  for (const [, , path] of clientResources) {
    assert.ok(existsSync('src/app' + path + '/page.tsx'), path);
    // Public specialty pages open directly; client tools stay behind login.
    if (path.startsWith('/especialidades')) assert.equal(landingAccess(path), path);
    else assert.equal(landingDestination(path), path);
  }
});

test('four editorial steps replace the notebook while preserving closing and benefits', () => {
 const {EventJourneys,Differentials,LandingClosing}=load('src/components/landing/editorial.tsx');
 const journeys=renderToStaticMarkup(React.createElement(EventJourneys));
 assert.equal((journeys.match(/<li>/g)||[]).length,4);
 for(const title of ['Pesquise','Compare','Contrate','Celebre'])assert.ok(journeys.includes(title));
 const html=[journeys,renderToStaticMarkup(React.createElement(Differentials)),renderToStaticMarkup(React.createElement(LandingClosing))].join('');
 assert.match(html,/href="\/cadastro"/);
 assert.doesNotMatch(html,/href="#"|R\$|579|139|49,90|Mais escolhido|<button/);
 assert.equal((html.match(/<article>/g)||[]).length,3);
});

test('resource search uses the real category route with structured city/UF and retained intent', () => {
  const pushes = [], errors = [];
  const deps = {
    react: { ...React, useState: () => ['', value => errors.push(value)], useTransition: () => [false, fn => fn()] },
    'next/navigation': { useRouter: () => ({ push: path => pushes.push(path) }) },
  };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync('src/components/landing/resource-search.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, URLSearchParams,
    FormData: class { constructor(values) { this.values = values; } get(key) { return this.values[key]; } },
    require(name) { return deps[name] || (name === '@/lib/landing-destination' ? { landingAccess } : name === '@/lib/marketplace/category-types' ? load('src/lib/marketplace/category-types.ts') : name === '@/components/icon' ? { Icon: () => null } : name.endsWith('.module.css') ? { default: {} } : name === 'react/jsx-runtime' ? loadRuntime : {}); },
  });
  function submit(data) { const tree = exports.ResourceSearch({ categories: snapshot }); tree.props.onSubmit({ preventDefault() {}, currentTarget: data }); }
  const category = snapshot.find(c => c.id === 'photographer');
  submit({ category: category.slug, city: ' Assis ', state: 'SP' });
  const target = new URL(pushes[0], 'https://decpro.test');
  assert.equal(target.pathname, '/especialidades/' + category.slug);
  assert.equal(target.searchParams.get('city'), 'Assis'); assert.equal(target.searchParams.get('state'), 'SP');
  for (const invalid of [{ city: '' }, { state: '' }, { state: 'ZZ' }, { category: 'fake' }]) submit({ category: category.slug, city: 'Assis', state: 'SP', ...invalid });
  assert.equal(pushes.length, 1); assert.equal(errors.filter(Boolean).length, 4);
});
import * as loadRuntime from 'react/jsx-runtime';

test('editorial home introduces Romam before discovery and preserves search and footer flows', () => {
 const source=readFileSync('src/app/page.tsx','utf8');
 const sequence=['HomeHeader','HomeHero','HomeCategories','HomePanel','HomeSteps','HomeEcosystem','HomeForProfessionals','HomeFaq','HomeApp','LandingFooter'];
 let previous=-1;for(const name of sequence){const index=source.indexOf('<'+name);assert.ok(index>previous,name);previous=index;}
 assert.match(source,/<LandingSearch [^>]*skin=\{searchSkin\}/);
 assert.match(source,/<HomeFaq\/>\s*<HomeApp\/>\s*<\/main>\s*<LandingFooter\/>/);
 assert.doesNotMatch(source,/Pricing|Plans|DashboardPreview|<DarkFinalCTA/);
 const sections=readFileSync('src/components/home/sections.tsx','utf8')+readFileSync('src/components/home/how-it-works.tsx','utf8');
 for(const id of ['busca','categorias','ecossistema','como-funciona','profissionais','duvidas'])assert.ok(sections.includes(`id="${id}"`),id);
 assert.doesNotMatch(sections,/R\$|\+500|10\.000|href="#"/);
 const panel=readFileSync('src/components/home/panel-showcase.tsx','utf8');
 assert.match(panel,/className=\{s\.laptop\} aria-hidden="true"/);assert.match(panel,/className=\{s\.phone\} aria-hidden="true"/);
 assert.doesNotMatch(panel,/\+\d|clientes satisfeitos|fornecedores cadastrados|href="#"/);
 const css=readFileSync('src/components/home/home.module.css','utf8');
 assert.match(css,/@media\(max-width:640px\)/);assert.match(css,/\.supplierGrid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test('resource professional preview renders only real public DTOs and honest unavailable states', async () => {
  const category = snapshot.find(c => c.id === 'photographer'), region = { city: 'Assis', state: 'SP' };
  for (const mode of ['real', 'empty', 'error', 'no-region']) {
    let calls = 0;
    const { ResourceProvider } = categoryLoader({ './catalog-snapshot.json': snapshot, '@/lib/growth/data': {
      localProviders: async (slug, city) => {
        calls++; assert.equal(slug, category.seo_slug); assert.equal(city, 'assis-sp');
        if (mode === 'error') throw Error('denied');
        return { rows: mode === 'empty' ? [] : [{ slug: 'empresa-publicada', company: 'Empresa Publicada', category: 'Fotógrafos', city: 'Assis', state: 'SP', starting_price: null, trust: { review_count: 0, verified: false } }] };
      },
    } })('src/components/landing/continuation.tsx');
    const html = renderToStaticMarkup(await ResourceProvider({ category, region: mode === 'no-region' ? null : region }));
    assert.equal(calls, mode === 'no-region' ? 0 : 1);
    if (mode === 'real') {
      assert.match(html, /Empresa Publicada/); assert.match(html, /href="\/p\/empresa-publicada"/);
      assert.doesNotMatch(html, /Rafael|128|5\.0|Disponível|A partir|avaliações|Perfil verificado/);
    } else { assert.match(html, /role="status"/); assert.doesNotMatch(html, /Ver perfil/); }
  }
});

test('successful login resumes client intent, while other account types and invalid targets keep original routing', async () => {
  for (const [type, next, expected] of [
    ['client', '/cliente/explorar/fotografos?city=Assis&state=SP', '/cliente/explorar/fotografos?city=Assis&state=SP'],
    ['client', '//evil.test', '/cliente'], ['provider', '/cliente/sites', '/profissional'], ['decorator', '/cliente/sites', '/dashboard'],
  ]) {
    const supabase = { auth: { signInWithPassword: async () => ({ error: null }), getUser: async () => ({ data: { user: { id: 'fixture' } } }) } };
    const actions = categoryLoader({
      'next/navigation': { redirect: path => { throw Error('REDIRECT:' + path); } },
      'next/headers': { cookies: async () => ({ delete() {} }) },
      '@/lib/supabase/server': { createClient: async () => supabase },
      '@/lib/auth': { getWorkspace: async () => ({ organization: {} }), workspacePath: () => '/dashboard' },
      '@/lib/marketplace/account': { accountType: async () => type },
      '@/lib/admin': { ADMIN_COOKIE: 'fixture' }, '@/lib/organization-input': {},
    })('src/app/auth/actions.ts');
    const form = new FormData(); form.set('email', 'fixture@example.test'); form.set('password', 'example-password'); form.set('next', next);
    await assert.rejects(actions.login({}, form), error => error.message === 'REDIRECT:' + expected);
  }
});
