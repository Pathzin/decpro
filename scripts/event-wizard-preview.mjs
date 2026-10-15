import {readFileSync} from './source-files.mjs';
// Isolated UI fixtures: never authenticate or mutate production data.

import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const nativeRequire=createRequire(import.meta.url);
export function renderWizardPreview(step=0) {
 const cache=new Map();
 // Select the wizard's numeric step without coupling it to parent hook counts.
 const react={...React,useState(initial){return React.useState(initial===0?step:initial);}};
 function load(file){
  if(cache.has(file))return cache.get(file);
  const exports={};
  const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  vm.runInNewContext(code,{exports,Date,require(name){
   if(name==='react')return react;
   if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>React.createElement('a',{...props,prefetch:undefined},children)};
   if(name==='next/image')return {__esModule:true,default:props=>{const attributes={...props};delete attributes.priority;return React.createElement('img',attributes);}};
   if(name==='next/navigation')return {usePathname:()=>'/eventos/novo',useRouter:()=>({push(){},replace(){}})};
   if(name==='@/app/auth/actions')return {logout:async()=>{}};
   if(name==='@/app/eventos/novo/actions')return new Proxy({},{get:()=>()=>{throw new Error('Preview cannot execute actions');}});
   if(name.endsWith('.module.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>'wizard_'+key})};
   if(name.startsWith('@/'))return load('src/'+name.slice(2)+(name.includes('components')?'.tsx':'.ts'));
   if(name==='./client-intake')return load('src/components/events/client-intake.tsx');
   if(name==='./recommendations')return load('src/components/events/recommendations.tsx');
   if(name==='./frame')return load('src/components/workspace/frame.tsx');
   if(name==='./context-navigation')return load('src/components/workspace/context-navigation.tsx');
   if(name==='./brand')return load('src/components/brand.tsx');
   if(name==='./catalog')return load('src/lib/workspace/catalog.ts');
   if(name==='./icon')return load('src/components/icon.tsx');
   if(name==='./primitives')return load('src/components/ui/primitives.tsx');
   return nativeRequire(name);
  }},{filename:file});cache.set(file,exports);return exports;
 }
 const {EventWizard}=load('src/components/events/event-wizard.tsx'),{WorkspaceShell}=load('src/components/workspace/shell.tsx'),{emptyService}=load('src/lib/events/intake.ts');
 const categories=[{id:'photographer',name:'Fotografia'},{id:'florist',name:'Flores'},{id:'venue',name:'Local do evento'},{id:'furniture',name:'Mobiliário'}];
 const initial={request_id:'40000000-0000-4000-8000-000000000001',client:{full_name:'Cliente de teste'},event:{name:'Evento de teste',expected_budget:'20000',event_date:'2030-10-17',event_type:'Casamento',city:'Assis',state:'SP'},services:Object.fromEntries(categories.map(category=>[category.id,emptyService()])),palette:[]};
 initial.services.photographer={...emptyService(),state:'defined',name:'Fornecedor de teste',contract:{...emptyService().contract,enabled:true,total:'1000',paid:'200',due_date:'2030-10-17'}};
 const workspace={user:{id:"20000000-0000-4000-8000-000000000001"},fullName:'Usuária de teste',organization:{name:'Empresa de teste'}};
 return renderToStaticMarkup(React.createElement(WorkspaceShell,{workspace,title:'Novo evento',description:'Um passo de cada vez, do primeiro contato aos detalhes da celebração.'},React.createElement(EventWizard,{categories,options:[{kind:'type',id:'Casamento',label:'Casamento'}],initial,eventId:null,requestId:initial.request_id})));
}
