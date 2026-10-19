import {readFileSync} from '../scripts/source-files.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

import {createRequire} from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
const native=createRequire(import.meta.url);
function load(file,deps={}) {
 const exports={};const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInNewContext(code,{exports,console,Date,Map,Uint8Array,Response,ReadableStream,TextEncoder,require(name){if(name==='@/lib/workspace/signed-images')return load('src/lib/workspace/signed-images.ts');if(name==='server-only')return {};if(name==='@/lib/registration-fields')return load('src/lib/registration-fields.ts');if(name in deps)return deps[name];if(name==='./catalog')return load('src/lib/workspace/catalog.ts');if(name==='./validation')return load('src/lib/workspace/validation.ts',{'./catalog':load('src/lib/workspace/catalog.ts')});if(name==='./pagination')return load('src/lib/workspace/pagination.ts');if(name==='./images')return load('src/lib/workspace/images.ts');return native(name);}});return exports;
}
const tenant='10000000-0000-4000-8000-000000000001';
test('server paging applies tenant, filters, stable ordering and bounded range before returning rows',async () => {
 const calls=[];const query={then(resolve){resolve({data:[],count:10000,error:null})}};
 for(const method of ['select','eq','or','order','range'])query[method]=(...args)=>{calls.push([method,...args]);return query;};
 const {pagedRecords}=load('src/lib/workspace/pagination.ts');
 const page=await pagedRecords({organization:{id:tenant},supabase:{from:()=>query}},'clients',{q:'client,(*).%',page:'200'});
 assert.equal(page.rows.length,0);assert.equal(page.pageSize,24);assert.equal(page.total,10000);
 assert.ok(calls.some(x=>x[0]==='eq'&&x[1]==='organization_id'&&x[2]===tenant));
 assert.deepEqual(calls.find(x=>x[0]==='range'),['range',4776,4799]);
 assert.ok(!calls.find(x=>x[0]==='select')[1].includes('*'));
 assert.ok(!calls.find(x=>x[0]==='or')[1].includes('('));
 assert.ok(calls.some(x=>x[0]==='order'&&x[1]==='id'));
 calls.length=0;
 await pagedRecords({organization:{id:tenant},supabase:{from:()=>query}},'clients',{q:"ana.silva@example.com"});
 assert.ok(calls.find(x=>x[0]==='or')[1].includes('ana.silva@example.com'));
});
test('image signing is one batch for 24 cards and excludes foreign/traversal paths',async () => {
 const signed=[];const workspace={organization:{id:tenant},supabase:{storage:{from:()=>({createSignedUrls:async paths=>{signed.push(paths);return {data:paths.map(path=>({path,signedUrl:'https://example.test/'+path})),error:null}}})}}};
 const q=load('src/lib/workspace/queries.ts',{'next/navigation':{},'./access':{}});
 const paths=Array.from({length:24},(_,i)=>`${tenant}/inventory_items/${i}.optimized.webp`);
 const urls=await q.imageUrls(workspace,[...paths,'foreign/image.webp',`${tenant}/../escape.webp`,paths[0]]);
 assert.equal(signed.length,1);assert.equal(signed[0].length,24);assert.equal(urls.size,24);assert.ok(signed[0].every(p=>p.endsWith('.thumb.webp')));
});
test('image decoder rejects spoofed MIME and produces small private WebP variants without metadata',async () => {
 const {optimizeImage}=load('src/lib/workspace/images.ts');
 const original=await sharp({create:{width:2200,height:1400,channels:3,background:'#A88455'}}).png().toBuffer();
 const result=await optimizeImage(original,'image/png');
 const detail=await sharp(result.original).metadata(),thumb=await sharp(result.thumbnail).metadata();
 assert.ok(detail.width<=1600);assert.ok(thumb.width<=640);assert.equal(detail.format,'webp');assert.ok(!detail.exif);assert.ok(result.thumbnail.length<original.length);
 await assert.rejects(optimizeImage(original,'image/jpeg'));
 await assert.rejects(optimizeImage(new Uint8Array([255,216,255,1,2]),'image/jpeg'));
 await assert.rejects(optimizeImage(new Uint8Array(3*1024*1024+1),'image/png'));
});

test('complete quote printing streams bounded batches and escapes saved content',async () => {
 const fixtures=Array.from({length:205},(_,n)=>({id:String(n),description:n===0?'<script>alert(1)</script>':'Item '+n,quantity:1,unit_price:10,total:10}));
 const ranges=[];let selected=[];const query={then(resolve){resolve({data:selected,error:null});}};
 for(const method of ['select','eq','order','abortSignal']) query[method]=()=>query;
 query.range=(from,until)=>{ranges.push([from,until]);selected=fixtures.slice(from,until+1);return query;};
 const workspace={organization:{id:tenant,name:'Fixture'},fullName:'Fixture user',supabase:{from:()=>query}};
 const quote={id:'quote',event_id:'event',title:'Test quote',subtotal:2050,discount:0,total:2050,updated_at:'2026-10-07'};
 const route=load('src/app/orcamentos/[id]/imprimir/route.ts',{'@/lib/workspace/access':{requireActiveWorkspace:async()=>workspace},'@/lib/workspace/queries':{getRecord:async(_,resource)=>resource==='quotes'?quote:{principal_name:'Fixture',event_date:'2027-01-01',venue:'Fixture'}},'@/lib/workspace/catalog':load('src/lib/workspace/catalog.ts')});
 const response=await route.GET(new Request('http://localhost/test',{headers:{'x-nonce':'trusted-fixture'}}),{params:Promise.resolve({id:'quote'})});
 const html=await response.text();
 assert.ok(html.includes('<script nonce="trusted-fixture">'));
 assert.deepEqual(ranges,[[0,99],[100,199],[200,299]]);assert.ok(html.includes('Item 204'));assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert.ok(!html.includes('<script>alert(1)</script>'));assert.equal(response.headers.get('cache-control'),'private, no-store');
});
