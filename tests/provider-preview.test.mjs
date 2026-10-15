import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { categoryLoader } from '../scripts/category-preview.mjs';
const providers=Array.from({length:100},(_,id)=>({id:String(id),professional_name:'Profissional '+id,company_name:'Empresa '+id,category_name:'Fotógrafos',city:'Assis',state:'SP',starting_price:null,cover_path:null}));
const load=categoryLoader({'@/lib/marketplace/data':{text:(search,key)=>search[key]||'',money:value=>String(value)}});
const {ProviderPreviewSection}=load('src/components/ui/provider-preview-section.tsx');
for(const count of [0,1,2,100])test('preview renders '+Math.min(count,2)+' cards from '+count+' providers and retains full-list link',()=>{
 const html=renderToStaticMarkup(React.createElement(ProviderPreviewSection,{providers:providers.slice(0,count),renderCard:p=>React.createElement('article',null,p.company_name),moreHref:'/cliente/explorar/fotografos?city=Assis&state=SP&event_date=2035-11-15&budget=on',moreLabel:'Ver mais fotógrafos →'}));
 assert.equal((html.match(/<article/g)||[]).length,Math.min(count,2));
 assert.ok(html.includes("fotografos?city=Assis&amp;state=SP&amp;event_date=2035-11-15&amp;budget=on"));
 assert.match(html,/Ver mais fotógrafos/);if(!count)assert.match(html,/role="status"/);
});
test('application server preview preserves ranked RPC order and bounds response before rendering',async()=>{
 const calls=[];const profile={full_name:'Cliente',city:'Assis',state:'SP'};
 const query={select(){return this},eq(){return this},single:async()=>({data:profile,error:null})};
 const supabase={from:()=>query,rpc:async(name,args)=>{calls.push({name,args});return {data:{total:100,rows:providers.slice(0,12)},error:null}}};
 const actual=categoryLoader({'@/lib/auth':{requireIdentity:async()=>({user:{id:'client'},supabase})},'./account':{accountType:async()=> 'client'}})('src/lib/marketplace/data.ts');
 const result=await actual.discoverPreview({city:'Assis',state:'SP',event_date:'2035-11-15',page:'99',sort:'price',budget:'on'},'photographer');
 assert.deepEqual(result.rows.map(p=>p.id),['0','1']);assert.equal(result.total,100);assert.equal(calls.length,1);
 assert.equal(calls[0].name,'decpro_discover_catalog_preview');assert.equal(calls[0].args.p_page,1);assert.equal(calls[0].args.p_sort,'recommended');assert.equal(calls[0].args.p_category,'photographer');assert.equal(calls[0].args.p_date,'2035-11-15');assert.equal(calls[0].args.p_budget,true);
});
test('landing actually sends LIMIT 2 to PostgREST with deterministic ordering',async()=>{
 const calls=[];const query={select(){return this},eq(){return this},order(...args){calls.push(['order',...args]);return this},limit(value){calls.push(['limit',value]);return this},abortSignal:async()=>({data:providers.slice(0,2),error:null})};
 const {loadFeaturedProviders}=categoryLoader({'@supabase/supabase-js':{createClient:()=>({from:()=>query})},'@/lib/marketplace/data':{images:async()=>new Map()}})('src/components/landing/featured-providers.tsx');
 // Loader has isolated env by design; enable only synthetic configuration.
 const source=(await import('node:fs')).readFileSync('src/components/landing/featured-providers.tsx','utf8');
 const vm=await import('node:vm'),ts=await import('typescript');
 const exports={};vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{exports,Map,AbortSignal,process:{env:{NEXT_PUBLIC_SUPABASE_URL:'https://fixture.invalid',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'public-fixture'}},require:name=>name==='@supabase/supabase-js'?{createClient:()=>({from:()=>query})}:name==='@/lib/marketplace/data'?{images:async()=>new Map()}:{}});
 const result=await exports.loadFeaturedProviders();assert.equal(result.providers.length,2);assert.deepEqual(calls.filter(c=>c[0]==='limit'),[['limit',2]]);assert.equal(calls.filter(c=>c[0]==='order').length,2);assert.ok(loadFeaturedProviders);
});
test('provider card uses real values and never invents price, review or availability',()=>{
 const {ProviderCard}=load('src/components/marketplace/providers.tsx'),{CompareProvider}=load('src/components/growth/compare-selection.tsx');
 const html=renderToStaticMarkup(React.createElement(CompareProvider,null,React.createElement(ProviderCard,{provider:providers[0],urls:new Map()})));
 assert.match(html,/Valor sob consulta/);assert.match(html,/Histórias que merecem cuidado/);assert.doesNotMatch(html,/Perfil verificado|Disponível na data|avaliações verificadas|R$/);assert.match(html,/Ver perfil/);
});
test('empty landing keeps the full marketplace destination beneath its preview',async()=>{
 const {FeaturedProviders}=categoryLoader({'@/lib/marketplace/data':{images:async()=>new Map()}})('src/components/landing/featured-providers.tsx');
 const html=renderToStaticMarkup(await FeaturedProviders());
 assert.match(html,/Boas conexões/);assert.match(html,/href="\/cadastro"/);
 assert.match(html,/provider-preview-more[\s\S]*href="\/cliente\/explorar"/);
 assert.equal((html.match(/provider-preview-item/g)||[]).length,0);
});


test('compact provider card preserves identity, avatar fallback, proof and profile search context',()=>{
 const {ProviderCard}=load('src/components/marketplace/providers.tsx');
 const p={...providers[0],professional_name:'Mariana Silva',company_name:'Estúdio de Fotografia',avatar_path:'/avatar.optimized.webp',cover_path:null,starting_price:2400,search_date:'2035-11-15',date_availability:'available',partner:true,trust:{rating:4.9,review_count:37,verified:true}};
 const html=renderToStaticMarkup(React.createElement(ProviderCard,{provider:p,urls:new Map([['/avatar.thumb.webp','/signed-avatar.webp']]),search:{city:'Assis',state:'SP',budget:'off'}}));
 assert.match(html,/<h3[^>]*title="Estúdio de Fotografia · Mariana Silva"[^>]*>Estúdio de Fotografia<\/h3>/);
 assert.match(html,/src="\/signed-avatar.webp"/);assert.match(html,/37 avaliações verificadas/);assert.match(html,/aria-label="Perfil verificado"/);assert.match(html,/Parceiro/);assert.match(html,/aria-label="Disponível na sua data"/);
 assert.match(html,/event_date=2035-11-15/);assert.match(html,/city=Assis/);assert.match(html,/budget=off/);
 assert.match(html,/aria-label="Mais opções para Estúdio de Fotografia"/);assert.match(html,/Comparar/);
});

test('compact preview retains the two-item bound and full-list link with any input size',()=>{
 const html=renderToStaticMarkup(React.createElement(ProviderPreviewSection,{variant:'compact',providers,renderCard:p=>React.createElement('article',null,p.company_name),moreHref:'/cliente/explorar/fotografos'}));
 assert.match(html,/provider-preview-compact/);assert.equal((html.match(/<article/g)||[]).length,2);assert.match(html,/href="\/cliente\/explorar\/fotografos"/);
});
