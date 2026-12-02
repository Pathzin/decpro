import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import { fixture, ub } from './macrophase-fixture.mjs';
import { categoryLoader } from '../scripts/category-preview.mjs';

const snapshot = JSON.parse(readFileSync('src/components/landing/catalog-snapshot.json', 'utf8'));
const cities = JSON.parse(readFileSync('public/data/landing-cities.json', 'utf8'));
const load = categoryLoader({ './catalog-snapshot.json': snapshot });
const catalog = load('src/components/landing/catalog.ts');
let db, publicProvider;
async function anonymous(name, args) {
  await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)");
  try { return (await db.query(`select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) as result`, args)).rows[0].result; }
  finally { await db.exec('reset role'); }
}
before(async () => {
  ({ db } = await fixture());
  publicProvider = (await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,public_discovery,commercial_email,phone) values($1,'photographer','Pessoa do Teste','Empresa Publicada','Assis','SP',true,true,'private@example.test','18999999999') returning id", [ub])).rows[0].id;
  await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'photographer','Outra Pessoa','Empresa Restrita','Assis','SP',true,false)", [ub]);
});
after(() => db?.close());

test('historical metadata snapshot preserves canonical catalog IDs/slugs while live aliases may be enriched', async () => {
  const { rows } = await db.query('select id,name,display_name,slug,seo_slug,aliases,icon,sort_order,active,is_featured,description from provider_categories order by sort_order,id');
  const withoutAliases = row => Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'aliases'));
  assert.deepEqual(snapshot.map(withoutAliases), rows.map(withoutAliases));
  for (const category of snapshot) for (const alias of category.aliases) assert.ok(rows.find(c=>c.id===category.id).aliases.includes(alias));
  for (const key of ['decoration', 'buffet', 'photography', 'venues', 'music', 'ceremonial']) assert.ok(catalog.findLandingCategories(key, snapshot).length);
  assert.equal(catalog.findLandingCategories('Fotógrafos', snapshot)[0].id, 'photographer');
  assert.deepEqual(catalog.findLandingCategories('Foto e Vídeo', snapshot).map(c => c.id), ['photographer', 'filmmaker']);
  assert.deepEqual(catalog.findLandingCategories('Música', snapshot).map(c => c.id).sort(), ['band', 'dj']);
  assert.equal(catalog.findLandingCategories('Inexistente', snapshot).length, 0);
});

test('municipality resolution handles accents, unique cities and ambiguous names without inventing UF', () => {
  assert.ok(cities.length >= 5500); assert.equal(new Set(cities.map(([, state]) => state)).size, 27);
  for (const value of ['Assis', 'Assis - SP', 'Assis, SP']) assert.deepEqual({ ...catalog.resolveLandingRegion(value, cities) }, { city: 'Assis', state: 'SP' });
  assert.deepEqual({ ...catalog.resolveLandingRegion('Candido Mota / sp', cities) }, { city: 'Cândido Mota', state: 'SP' });
  assert.equal(catalog.resolveLandingRegion('Bom Jesus', cities), null);
  assert.equal(catalog.resolveLandingRegion('Assis - ZZ', cities), null);
  assert.equal(catalog.resolveLandingRegion('Assis - PR', cities), null);
  assert.equal(catalog.resolveLandingRegion('javascript:alert(1)', cities), null);
  const suggest = value => catalog.suggestLandingCities(value, cities).map(([city, state]) => `${city} - ${state}`);
  assert.ok(suggest('assis')[0].startsWith('Assis - '));
  assert.ok(suggest('Assis, SP').includes('Assis - SP'));
  assert.ok(suggest('santo antonio de leverger').includes('Santo Antônio de Leverger - MT'));
  assert.ok(suggest('leverger').includes('Santo Antônio de Leverger - MT'));
  assert.ok(suggest('olho dagua').some(city => city.startsWith('Olho d')));
  assert.equal(suggest('a').length, 0);
  for (const [city, state] of [['Campo Grande', 'RN'], ['Lauro Müller', 'SC'], ['Quixaba', 'PB'], ['São Caitano', 'PE'], ['Assú', 'RN']]) assert.ok(cities.some(item => item[0] === city && item[1] === state), city);
});

test('category shortcuts resolve existing public regional routes and preserve grouped services', () => {
  assert.equal(catalog.landingCategoryHref('venues', snapshot, { city: 'Assis', state: 'SP' }), '/especialidades/venues?city=Assis&state=SP');
  assert.equal(catalog.landingCategoryHref('buffet', snapshot, { city: 'Cândido Mota', state: 'SP' }), '/especialidades/buffet?city=C%C3%A2ndido+Mota&state=SP');
  assert.equal(catalog.landingCategoryHref('photography', snapshot, { city: 'Assis', state: 'SP' }), '/especialidades/photography?city=Assis&state=SP');
  assert.equal(catalog.landingCategoryHref('music', snapshot), '/especialidades/music');
  assert.match(catalog.landingCategoryHref('unknown', snapshot), /^\/\?service=unknown#busca$/);
});

test('public search uses the existing anonymous RPC and publication rule without revealing marketplace-only or private fields', async () => {
  const found = await anonymous('decpro_public_local_page', ['fotografos', 'assis-sp']);
  assert.equal(found.total, 1); assert.equal(found.rows[0].id, publicProvider);
  assert.equal(found.rows[0].phone, null); assert.equal(found.rows[0].commercial_email, undefined);
  await db.query('update provider_profiles set active=false where id=$1', [publicProvider]);
  assert.equal((await anonymous('decpro_public_local_page', ['fotografos', 'assis-sp'])).total, 0);
  await db.query('update provider_profiles set active=true where id=$1', [publicProvider]);
  assert.equal((await anonymous('decpro_public_local_page', ['buffet', 'assis-sp'])).total, 0);
});

test('grouped public results render real DTOs, keep pagination destinations and have honest empty/error states', async () => {
  const calls = [];
  const scoped = categoryLoader({ './catalog-snapshot.json': snapshot, '@/lib/growth/data': { localProviders: async (slug, region) => { calls.push({ slug, region }); return anonymous('decpro_public_local_page', [slug, region]); } } });
  const { LandingSearchResults } = scoped('src/components/landing/search-results.tsx');
  const region = { city: 'Assis', state: 'SP' };
  const html = renderToStaticMarkup(await LandingSearchResults({ categories: catalog.findLandingCategories('Foto e Vídeo', snapshot), region }));
  assert.match(html, /Empresa Publicada/); assert.doesNotMatch(html, /Empresa Restrita|private@example/);
  assert.equal(calls.length, 2); assert.deepEqual(calls.map(c => c.slug), ['fotografos', 'filmmakers']);
  const empty = renderToStaticMarkup(await LandingSearchResults({ categories: catalog.findLandingCategories('Buffet', snapshot), region }));
  assert.match(empty, /Ainda não encontramos perfis públicos/); assert.match(empty, /href="\/especialidades"/);
  const failing = categoryLoader({ './catalog-snapshot.json': snapshot, '@/lib/growth/data': { localProviders: async () => { throw Error('private remote diagnostic'); } } })('src/components/landing/search-results.tsx');
  const error = renderToStaticMarkup(await failing.LandingSearchResults({ categories: snapshot.slice(0, 1), region }));
  assert.match(error, /role="alert"/); assert.doesNotMatch(error, /private remote diagnostic/);
});

test('landing composition keeps semantic working destinations, no fabricated metrics and deterministic server markup', () => {
  const parts = load('src/components/landing/sections.tsx');
  const markup = () => renderToStaticMarkup(React.createElement(React.Fragment, null, React.createElement(parts.HeroSection), React.createElement(parts.FeaturedCategories), React.createElement(parts.HowItWorks), React.createElement(parts.FinalCTA), React.createElement(parts.LandingFooter)));
  const html = markup(); assert.equal(html, markup());
  assert.match(html, /Os melhores<br\/>fornecedores para<br\/>o seu evento/);
  for (const anchor of ['busca', 'categorias', 'como-funciona']) assert.match(html, new RegExp('id="' + anchor + '"'));
  for (const href of ['/cadastro', '/cadastro/decoradora', '/especialidades', '/privacidade', '/termos']) assert.ok(html.includes('href="' + href + '"'), href);
  assert.doesNotMatch(html, /\+500|10\.000|4\.9 estrelas|href="#"|href="\/blog"|aria-disabled/);
  assert.match(html, /href="\/especialidades"/);
  assert.equal((html.match(/class="market_number"/g) || []).length, 4);
});

test('web photographs are local optimized WebP assets, with only the hero requesting preload', async () => {
  for (const name of ['hero-bride', 'decoration', 'buffet', 'photography', 'music', 'ceremony', 'cake', 'flowers', 'lighting']) {
    const file = `public/images/landing/${name}.webp`, meta = await sharp(file).metadata();
    assert.equal(meta.format, 'webp'); assert.ok(statSync(file).size < 500000, name);
  }
  const source = readFileSync('src/components/landing/sections.tsx', 'utf8') + readFileSync('src/components/landing/hero-slideshow.tsx', 'utf8') + readFileSync('src/components/landing/header.tsx', 'utf8');
  assert.equal((source.match(/\bpreload\b/g) || []).length, 1);
  assert.doesNotMatch(source, /src="https:\/\//);
});

test('category presentation respects the live active catalog instead of rendering inactive shortcuts', () => {
  const { FeaturedCategories } = load('src/components/landing/sections.tsx');
  const one = renderToStaticMarkup(React.createElement(FeaturedCategories, { categoryKeys: ['buffet'] }));
  assert.match(one, /Explorar Buffet/); assert.doesNotMatch(one, /Explorar Decoração|Explorar Música/);
  const empty = renderToStaticMarkup(React.createElement(FeaturedCategories, { categoryKeys: [] }));
  assert.match(empty, /role="status"/); assert.doesNotMatch(empty, /class="market_categoryCard"/);
});

test('live landing catalog preserves denied table access and surfaces unavailable public metadata without stale fallback', async () => {
  for (const failed of [true,false]) {
    const client={};
    const catalogModule=categoryLoader({'@/lib/public-data':{anonymousClient:()=>client},'@/lib/marketplace/categories':{loadPublicCategories:async value=>{assert.equal(value,client);if(failed)throw Error('Catalog unavailable');return [{id:'future_skill',active:true}];}}})('src/components/landing/catalog-data.ts');
    if(failed)await assert.rejects(catalogModule.loadLandingCatalog(),/Catalog unavailable/);
    else assert.equal((await catalogModule.loadLandingCatalog())[0].id,'future_skill');
  }
});

test('anonymous landing reads only live public catalog RPC metadata, with no table SELECT or snapshot fallback', async () => {
  const calls=[];
  const client={from(){throw Error('Private table access forbidden');},rpc:async(name,args)=>{calls.push({name,args});return {data:{total:1,rows:[{id:'new_category',active:true}]},error:null};}};
  const catalogModule=categoryLoader({'@/lib/public-data':{anonymousClient:()=>client}})('src/components/landing/catalog-data.ts');
  assert.equal((await catalogModule.loadLandingCatalog())[0].id,'new_category');
  assert.deepEqual(calls.map(c=>c.name),['decpro_public_category_page']);
});


test('featured public search retains the canonical publication boundary and narrow DTO for anonymous viewers', async () => {
  const names=[];
  const {loadFeaturedProviders}=categoryLoader({'@/lib/public-data':{anonymousClient:()=>({rpc:async(name,args)=>{
    names.push(name);return {data:await anonymous(name,[args.p_search,args.p_category,args.p_city,args.p_state,args.p_page]),error:null};
  }})}})('src/components/landing/featured-providers.tsx');
  const found=await loadFeaturedProviders();assert.equal(found.unavailable,false);assert.equal(found.providers.length,1);assert.equal(found.providers[0].id,publicProvider);
  assert.equal(found.providers[0].phone,null);assert.equal(found.providers[0].commercial_email,undefined);
  await db.query('update provider_profiles set public_discovery=false where id=$1',[publicProvider]);
  assert.equal((await loadFeaturedProviders()).providers.length,0);
  await db.query('update provider_profiles set public_discovery=true,active=false where id=$1',[publicProvider]);
  assert.equal((await loadFeaturedProviders()).providers.length,0);
  await db.query('update provider_profiles set active=true where id=$1',[publicProvider]);
  assert.equal((await loadFeaturedProviders()).providers.length,1);assert.ok(names.every(name=>name==='decpro_public_search'));
});
