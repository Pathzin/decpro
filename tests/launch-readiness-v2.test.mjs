import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {categoryLoader} from '../scripts/category-preview.mjs';
import {fixture,ub} from './macrophase-fixture.mjs';
const origin='https://fixture.test',pure=categoryLoader(),seo=pure('src/lib/growth/seo.ts');
const provider={id:'84000000-0000-4000-8000-000000000001',slug:'fornecedor-qa',name:'Pessoa QA',company:'Empresa QA',category:'Fotógrafos',category_slug:'fotografos',region_slug:'assis-sp',city:'Assis',state:'SP',description:'Fotografia real QA',starting_price:null,experience_years:null,trust:{rating:null,review_count:0,verified:false,completed_events:0,response_hours:null},portfolio:[],portfolio_total:0};
const props=(params,search={})=>({params:Promise.resolve(params),searchParams:Promise.resolve(search)});
test('public metadata has consistent absolute canonical, Open Graph, Twitter and locale',()=>{
 const m=seo.publicMetadata(origin,'/fotografos/assis-sp','Fotógrafos em Assis','Perfis reais',{image:'/images/landing/hero-bride.webp',index:false});
 assert.equal(m.alternates.canonical,origin+'/fotografos/assis-sp');assert.equal(m.openGraph.url,m.alternates.canonical);assert.equal(m.openGraph.locale,'pt_BR');assert.equal(m.openGraph.siteName,'Romam');assert.equal(m.twitter.card,'summary_large_image');assert.equal(m.twitter.images[0],origin+'/images/landing/hero-bride.webp');assert.equal(m.robots.index,false);
});
test('homepage indexes only the clean canonical and shares the existing hero image',async()=>{
 const route=categoryLoader({'@/lib/public-data':{siteOrigin:()=>origin},'../../public/data/landing-cities.json':[]})('src/app/page.tsx');
 const m=await route.generateMetadata({searchParams:Promise.resolve({})});assert.equal(m.robots.index,true);assert.equal(m.alternates.canonical,origin+'/');assert.ok(m.openGraph.images[0].url.endsWith('/images/landing/garden-ceremony.webp'));
 for(const query of [{city:'Assis',state:'SP'},{service:'Fotografia'},{page:'2'}]){const filtered=await route.generateMetadata({searchParams:Promise.resolve(query)});assert.equal(filtered.robots.index,false);assert.equal(filtered.alternates.canonical,m.alternates.canonical);}
});
test('profile share metadata excludes demo/additional portfolio pages and includes only public cover',async()=>{
 let row={...provider,cover:'photo.optimized.webp'};
 const route=categoryLoader({'@/lib/public-data':{siteOrigin:()=>origin},'@/lib/growth/data':{publicProfile:async()=>row},'next/navigation':{notFound(){throw Error('NOT_FOUND');}}})('src/app/p/[slug]/page.tsx');
 let m=await route.generateMetadata(props({slug:row.slug}));assert.equal(m.robots.index,true);assert.equal(m.openGraph.images[0].url,origin+'/p/'+row.slug+'/imagem/photo.optimized.webp');
 m=await route.generateMetadata(props({slug:row.slug},{page:'2'}));assert.equal(m.robots.index,false);assert.equal(m.alternates.canonical,origin+'/p/'+row.slug);
 row={...provider,is_demo:true};m=await route.generateMetadata(props({slug:row.slug}));assert.equal(m.robots.index,false);assert.equal(m.robots.follow,false);
 row=null;await assert.rejects(route.generateMetadata(props({slug:'missing'})),/NOT_FOUND/);
});
test('regional canonical follows the real DTO SEO slug instead of a different category alias',async()=>{
 const payload={category_slug:'old-alias',rows:[{...provider}],total:3};
 const data=categoryLoader({'@/lib/public-data':{anonymousClient:()=>({rpc:async()=>({data:payload,error:null})})}})('src/lib/growth/data.ts');
 assert.equal((await data.localProviders('old-alias','assis-sp')).category_slug,'fotografos');
 assert.equal(payload.category_slug,'old-alias');
});
test('regional metadata noindexes empty, low-supply and additional pages without inventing cities',async()=>{
 let local={category:'Fotógrafos',category_slug:'fotografos',city:'Assis',state:'SP',region_slug:'assis-sp',total:0,real_total:0,indexable:false,rows:[]};
 const route=categoryLoader({'@/lib/public-data':{siteOrigin:()=>origin},'@/lib/growth/data':{localProviders:async()=>local}})('src/app/[category]/[region]/page.tsx');
 let m=await route.generateMetadata(props({category:'old-alias',region:'assis-sp'}));assert.equal(m.robots.index,false);assert.equal(m.alternates.canonical,origin+'/fotografos/assis-sp');
 local={...local,total:3,real_total:3,indexable:true,rows:[provider]};m=await route.generateMetadata(props({category:'fotografos',region:'assis-sp'}));assert.equal(m.robots.index,true);
 m=await route.generateMetadata(props({category:'fotografos',region:'assis-sp'},{page:'2'}));assert.equal(m.robots.index,false);
});
test('unknown regional page retains the actual notFound path and noindex metadata',async()=>{
 const route=categoryLoader({'@/lib/public-data':{siteOrigin:()=>origin},'@/lib/growth/data':{localProviders:async()=>null},'next/navigation':{notFound(){throw Error('NOT_FOUND');}}})('src/app/[category]/[region]/page.tsx');
 const p=props({category:'missing',region:'assis-sp'});await assert.rejects(route.generateMetadata(p),/NOT_FOUND/);await assert.rejects(route.default(p),/NOT_FOUND/);
});
test('provider structured data uses LocalBusiness, truthful location and no invented reviews',()=>{
 const {providerSchema,serializeSchema}=pure('src/lib/growth/links.ts');const schema=providerSchema(provider,origin+'/p/'+provider.slug);
 assert.equal(schema['@type'],'LocalBusiness');assert.equal(schema.serviceType,undefined);assert.equal(schema.knowsAbout,'Fotógrafos');assert.equal(schema.aggregateRating,undefined);assert.equal(schema.review,undefined);assert.equal(schema.address.streetAddress,undefined);assert.equal(schema.address.addressLocality,'Assis');assert.ok(!serializeSchema({text:'</script>'}).includes('</script>'));
 const rated=providerSchema({...provider,trust:{rating:4.5,review_count:2},reviews:[{author:'Cliente Romam',rating:4,comment:'Comentário real QA',created_at:'2026-10-20'}]},origin+'/p/'+provider.slug);assert.equal(rated.aggregateRating.reviewCount,2);assert.equal(rated.review[0].reviewBody,'Comentário real QA');
});
test('visible public breadcrumbs and schema agree on meaningful destinations',()=>{
 const items=[{name:'Romam',href:'/'},{name:'Fotógrafos em Assis',href:'/fotografos/assis-sp'},{name:'Empresa QA'}];
 const html=renderToStaticMarkup(React.createElement(pure('src/components/growth/public-breadcrumbs.tsx').PublicBreadcrumbs,{items}));assert.match(html,/aria-label="Caminho de navegação"/);assert.match(html,/aria-current="page"/);assert.ok(html.includes('/fotografos/assis-sp'));
 const data=seo.breadcrumbSchema(items.map(i=>({name:i.name,url:origin+(i.href||'/p/fornecedor-qa')})));assert.deepEqual(data.itemListElement.map(i=>i.position),[1,2,3]);assert.equal(data.itemListElement[1].item,origin+'/fotografos/assis-sp');
});
test('card thumbnail helper preserves demo and legacy assets and leaves full-size profile URLs available',()=>{
 const {publicProviderImage,publicProviderThumbnail}=pure('src/lib/marketplace/demo.ts');assert.equal(publicProviderThumbnail(provider,'photo.optimized.webp'),'/p/fornecedor-qa/imagem/photo.thumb.webp');assert.equal(publicProviderImage(provider,'photo.optimized.webp'),'/p/fornecedor-qa/imagem/photo.optimized.webp');assert.equal(publicProviderThumbnail({...provider,is_demo:true},'/images/demo.webp'),'/images/demo.webp');assert.equal(publicProviderThumbnail(provider,'legacy.webp'),'/p/fornecedor-qa/imagem/legacy.webp');assert.equal(publicProviderThumbnail(provider,null),null);
});
function sitemapLoader(reply){return categoryLoader({'@/lib/public-data':{siteOrigin:()=>origin,anonymousClient:()=>({rpc:async(_name,args)=>reply(args.p_page)})}})('src/app/sitemap.ts').default;}
test('sitemap pages all published URLs in bounded 500-entry batches without duplicates',async()=>{
 const calls=[];const result=await sitemapLoader(page=>{calls.push(page);return {data:{total:501,rows:page===1?Array.from({length:500},(_,i)=>'/p/qa-'+i):['/fotografos/assis-sp']},error:null};})();assert.deepEqual(calls,[1,2]);assert.equal(result.length,503);assert.equal(result[1].url,origin+'/como-funciona');assert.equal(result[502].url,origin+'/fotografos/assis-sp');
});
test('sitemap rejects external/private paths, malformed transport, partial pages and overflow',async()=>{
 for(const data of [{total:1,rows:['//external.test/path']},{total:1,rows:['/cliente/assis-sp']},{total:1,rows:['/p/../../private']},{total:1,rows:[]},{total:501,rows:['/p/qa']},{total:50000,rows:[]},null])await assert.rejects(sitemapLoader(()=>({data,error:null}))());
 assert.equal((await sitemapLoader(()=>({data:{total:0,rows:[]},error:null}))()).length,2);
 await assert.rejects(sitemapLoader(()=>({data:null,error:{code:'42501'}}))());
});
test('robots protects the real admin path and keeps public regional/profile crawling possible',()=>{
 const robots=categoryLoader({'@/lib/public-data':{siteOrigin:()=>origin}})('src/app/robots.ts').default();assert.ok(!JSON.stringify(robots).includes('olimbo'));assert.ok(!robots.rules.disallow.includes('/p'));assert.ok(!robots.rules.disallow.includes('/e'));assert.equal(robots.sitemap,origin+'/sitemap.xml');
});
let db,rpc;
before(async()=>{({db,rpc}=await fixture());for(let n=0;n<4;n++)await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,public_discovery,public_slug) values($1,'photographer',$2,$2,'Assis','SP',true,$3,$4)",[ub,'Fornecedor Regional QA '+n,n!==3,'regional-launch-qa-'+n]);});after(()=>db?.close());
test('real SQL index only includes authorized profiles and sufficiently populated Assis pages',async()=>{
 await db.exec('set role anon');try{const index=await rpc('decpro_public_index_page');assert.ok(index.rows.includes('/fotografos/assis-sp'));assert.ok(index.rows.includes('/p/regional-launch-qa-0'));assert.ok(!index.rows.includes('/p/regional-launch-qa-3'));assert.ok(!index.rows.includes('/fotografos/cidade-inventada-sp'));}finally{await db.exec('reset role');}
 await db.exec("update provider_profiles set active=false where public_slug='regional-launch-qa-0'");
 await db.exec('set role anon');try{const index=await rpc('decpro_public_index_page');assert.ok(!index.rows.includes('/fotografos/assis-sp'));assert.ok(!index.rows.includes('/p/regional-launch-qa-0'));}finally{await db.exec('reset role');}
});
