import {readFileSync} from '../scripts/source-files.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';

import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';

const source=readFileSync('public/sw.js','utf8');
function worker(code=source){
 const handlers={},stored=new Map();let version='old',offline=false,requests=0;
 const cache={async match(req){return stored.get(typeof req==='string'?req:req.url)?.clone()},async put(req,response){stored.set(req.url,response)},async addAll(){}};
 vm.runInNewContext(code,{URL,self:{location:{origin:'https://decpro.test'},addEventListener:(event,handler)=>handlers[event]=handler},caches:{open:async()=>cache},fetch:async()=>{requests++;if(offline)throw Error('offline');return new Response(version)}});
 return {stored,get requests(){return requests},setVersion(value){version=value},offline(){offline=true},async get(path){let result;handlers.fetch({request:new Request('https://decpro.test'+path),respondWith(value){result=value}});return result?await(await result).text():null}};
}
test('reproduces cache-first stale CSS at a reused chunk URL and serves current CSS with the fix',async()=>{
 const legacy=worker(source.replace(/ \/\/ Development[\s\S]*?\n const hit=/,' const hit='));
 assert.equal(await legacy.get('/_next/static/chunks/app.css'),'old');legacy.setVersion('new');assert.equal(await legacy.get('/_next/static/chunks/app.css'),'old');assert.equal(legacy.requests,1);
 const fixed=worker();assert.equal(await fixed.get('/_next/static/chunks/app.css'),'old');fixed.setVersion('new');assert.equal(await fixed.get('/_next/static/chunks/app.css'),'new');assert.equal(fixed.requests,2);
 fixed.offline();assert.equal(await fixed.get('/_next/static/chunks/app.css'),'new');
});
test('static JavaScript refreshes too, while private/API/HTML requests never enter the asset cache',async()=>{
 const fixed=worker();await fixed.get('/_next/static/chunks/app.js');fixed.setVersion('new-js');assert.equal(await fixed.get('/_next/static/chunks/app.js'),'new-js');
 for(const path of ['/cliente','/api/private','/storage/signed/image?token=secret','/_next/static/app.css?private=1'])assert.equal(await fixed.get(path),null);
 assert.equal(fixed.stored.size,1);
});
async function pwa(mode){
 const effects=[],removed=[],deleted=[],registered=[];
 const code=ts.transpileModule(readFileSync('src/components/growth/pwa.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const exports={};
 const registration=url=>({active:{scriptURL:url},async unregister(){removed.push(url)}});
 vm.runInNewContext(code,{exports,process:{env:{NODE_ENV:mode}},window:{location:{origin:'https://decpro.test'},addEventListener(){},removeEventListener(){}},navigator:{serviceWorker:{register:async(...args)=>registered.push(args),getRegistrations:async()=>[registration('https://decpro.test/sw.js'),registration('https://decpro.test/other-worker.js')]}},caches:{keys:async()=>['decpro-public-assets-v1','other-cache'],delete:async name=>deleted.push(name)},URL,require:name=>name==='react'?{useEffect:fn=>effects.push(fn),useState:value=>[value,()=>{}]}:name==='react/jsx-runtime'?{jsx:React.createElement,jsxs:React.createElement}:null});
 exports.PWAInstall();for(const effect of effects)effect();for(let n=0;n<12;n++)await Promise.resolve();return {removed,deleted,registered};
}
test('development removes only the DecPro worker/caches instead of registering stale assets',async()=>{
 const result=await pwa('development');assert.equal(result.registered.length,0);assert.deepEqual(result.removed,['https://decpro.test/sw.js']);assert.deepEqual(result.deleted,['decpro-public-assets-v1']);
});
test('production keeps the PWA registration and offline support',async()=>{
 const result=await pwa('production');assert.equal(result.registered.length,1);assert.equal(result.registered[0][0],'/sw.js');assert.equal(result.removed.length,0);assert.equal(result.deleted.length,0);
});
