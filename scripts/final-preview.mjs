import {readFileSync,existsSync} from './source-files.mjs';
// Render actual components with synthetic data; no managed Auth or database.
import {createRequire} from 'node:module';import {posix} from 'node:path';import vm from 'node:vm';import ts from 'typescript';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
const native=createRequire(import.meta.url);
export const finalKinds=['privacy','admin_privacy'];
export async function renderFinal(kind){
 const cache=new Map(),uid='20000000-0000-4000-8000-000000000001',eid='40000000-0000-4000-8000-000000000001';
 const state={};
 const rows=[{id:eid,user_id:uid,request_type:'export',status:'pending',note:'Solicito uma cópia dos meus dados.',response:null,created_at:'2026-10-11T10:00:00Z'}];
 const query=new Proxy({},{get(_,key){if(key==='then')return resolve=>resolve({data:rows,error:null,count:1});return()=>query;}});
 const supabase={from:()=>query};
 function load(file){if(cache.has(file))return cache.get(file);const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{exports,Date,Intl,URL,JSON,require:name=>{
  if(name==='server-only')return {};
  if(name==='react')return {...React,useActionState:()=>[state,async()=>{},false]};
  if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>{delete props.prefetch;return React.createElement('a',{...props,prefetch:undefined},children);}};
  if(name==='@/lib/auth')return {requireIdentity:async()=>({supabase,user:{id:uid}}),requireAdmin:async()=>({supabase,user:{id:uid}})};
  if(name==='@/lib/admin')return {requireAdmin:async()=>({supabase,user:{id:uid}})};
  if(name.startsWith('@/app/')&&name.includes('actions'))return new Proxy({},{get:()=>async()=>({})});
  if(name.endsWith('.module.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>(name.includes('privacy')?'privacy':name.includes('admin')?'admin':'actions')+'_'+key})};
  if(name.startsWith('@/')||name.startsWith('./')){const path=name.startsWith('@/')?'src/'+name.slice(2):posix.join(posix.dirname(file),name);return load(existsSync(path+'.tsx')?path+'.tsx':path+'.ts');}
  return native(name);
 }},{filename:file});cache.set(file,exports);return exports;}
 let element;
 if(kind==='privacy'||kind==='admin_privacy'){const Page=load(kind==='privacy'?'src/app/conta/privacidade/page.tsx':'src/app/daniel/olimbo@@/decpro22/(panel)/privacidade/page.tsx').default;element=await Page({searchParams:Promise.resolve({})});}
 return renderToStaticMarkup(element);
}
