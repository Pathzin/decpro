// Local PostgreSQL/WASM only. No .env, Supabase, Auth service or production data.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {cpus,totalmem} from 'node:os';
import {performance} from 'node:perf_hooks';
import {fixture,ub} from '../tests/macrophase-fixture.mjs';
import {categoryLoader} from './category-preview.mjs';
const out='docs/audits/decpro2-04';mkdirSync(out,{recursive:true});
const {db,rpc}=await fixture();
try{
 const started=performance.now();
 await db.query(`insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,description,city,state,active,public_discovery,public_slug,starting_price)
 select $1,case when n%3=0 then 'decorator' when n%3=1 then 'photographer' else 'buffet' end,'Pessoa QA '||n,'Fornecedor QA '||lpad(n::text,5,'0'),
 'Servicos para casamento e eventos QA',case when n%2=0 then 'Assis' else 'Marilia' end,'SP',true,n%10<>0,'launch-capacity-qa-'||n,case when n%7=0 then null else n*10 end from generate_series(1,5000) n`,[ub]);
 await db.exec(`insert into provider_service_areas(provider_id,city,state) select id,'Candido Mota','SP' from provider_profiles where public_slug like 'launch-capacity-qa-%' and public_discovery;
 insert into provider_portfolio(provider_id,image_path,caption,position) select id,id||'/83000000-0000-4000-8000-000000000001.optimized.webp','Portfolio QA',0 from provider_profiles where public_slug like 'launch-capacity-qa-%';
 analyze public.provider_profiles;analyze public.provider_service_areas;analyze public.provider_portfolio;`);
 const counts=(await db.query('select count(*)::int total,count(*) filter(where public_discovery)::int published from provider_profiles')).rows[0];
 const indexes=(await db.query("select indexname,indexdef from pg_indexes where tablename in ('provider_profiles','provider_service_areas','provider_portfolio','supplier_requests') order by indexname")).rows;
 const cases=[];
 async function measure(name,fn,verify){const times=[];let value;for(let i=0;i<4;i++){const t=performance.now();value=await fn();times.push(Math.round((performance.now()-t)*100)/100);verify(value);}const warm=times.slice(1).sort((a,b)=>a-b);cases.push({name,coldMs:times[0],warmMs:times.slice(1),medianWarmMs:warm[1],maxWarmMs:warm.at(-1),rows:value?.rows?.length,total:value?.total});}
 await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)");
 await measure('all-name',()=>rpc('decpro_public_discovery',['','','','',1,'name']),v=>{assert.equal(v.total,4500);assert.equal(v.rows.length,12);});
 await measure('combined-service-category-region-price',()=>rpc('decpro_public_discovery',['casamento','photographer','Assis','SP',1,'price_asc']),v=>{assert.ok(v.total>0);assert.equal(v.rows.length,12);assert.ok(v.rows.every(r=>r.category_slug==='fotografos'));});
 await measure('service-area-without-duplicate-providers',()=>rpc('decpro_public_discovery',['','','Candido Mota','SP',1,'name']),v=>assert.equal(v.total,4500));
 await measure('last-page',()=>rpc('decpro_public_discovery',['','','','',375,'newest']),v=>{assert.equal(v.total,4500);assert.equal(v.rows.length,12);});
 await measure('empty',()=>rpc('decpro_public_discovery',['inexistente','','','',1,'name']),v=>assert.equal(v.total,0));
 await measure('regional-page',()=>rpc('decpro_public_local_page',['fotografos','assis-sp',1]),v=>{assert.ok(v.real_total>0);assert.equal(v.indexable,true);});
 await measure('public-profile',()=>rpc('decpro_public_profile',['launch-capacity-qa-1',1]),v=>{assert.equal(v.company,'Fornecedor QA 00001');assert.equal(v.portfolio.length,1);});
 const sitemapStart=performance.now();let total=1,paths=[];for(let page=1;(page-1)*500<total;page++){const result=await rpc('decpro_public_index_page',[page]);total=result.total;paths.push(...result.rows);}const sitemapMs=Math.round(performance.now()-sitemapStart);assert.ok(paths.length>=4500);assert.equal(paths.length,new Set(paths).size);assert.ok(!paths.includes('/p/launch-capacity-qa-10'));
 await db.exec('reset role');
 const load=categoryLoader(),images=await load('src/lib/workspace/images.ts').optimizeImage(readFileSync('public/images/landing/photography.webp'),'image/webp');
 const image={source:'existing photography.webp optimized through the production Sharp helper',originalBytes:images.original.length,thumbnailBytes:images.thumbnail.length,reductionPercent:Math.round(100*(1-images.thumbnail.length/images.original.length)),twelveCardsOriginalBytes:images.original.length*12,twelveCardsThumbnailBytes:images.thumbnail.length*12};
 writeFileSync(out+'/capacity.json',JSON.stringify({date:'2026-10-21',environment:{runtime:process.version,database:'PGlite/WASM single serialized process; full local migration chain',platform:process.platform,architecture:process.arch,logicalCPUs:cpus().length,memoryGiB:Math.round(totalmem()/1024**3)},method:{providers:5000,published:4500,unpublished:500,primaryCategories:3,serviceAreas:4500,portfolioRows:5000,samplesPerCase:4,warmSamples:3,concurrentClients:1},counts,cases,sitemap:{urls:paths.length,milliseconds:sitemapMs,rpcPages:Math.ceil(total/500)},image,indexes,totalMs:Math.round(performance.now()-started),limitations:['No network latency, Supabase pooler, concurrent clients or production I/O','Three warm samples are descriptive, not statistically robust percentiles','Synthetic QA records never leave local process; not proven production capacity'],remoteChanges:false},null,2)+'\n');
 console.log(JSON.stringify({counts,cases,sitemapMs,image}));
}finally{await db.close();}
