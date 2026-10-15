import {readFileSync} from './source-files.mjs';
﻿// Isolated hydration fixture for the actual filter dialog and provider components.

import {createRequire} from 'node:module';
import {posix} from 'node:path';
import ts from 'typescript';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {categoryLoader} from './category-preview.mjs';
const native=createRequire(import.meta.url);
const files=['src/components/ui/intent-link.tsx','src/components/marketplace/providers.tsx','src/components/marketplace/provider-filters.tsx','src/components/marketplace/budget-filter.tsx','src/components/marketplace/date-filter.tsx','src/components/marketplace/trust.tsx','src/components/ui/provider-preview-section.tsx','src/components/ui/provider-photo.tsx','src/components/growth/compare-selection.tsx','src/components/growth/comparison.tsx','src/components/icon.tsx','src/components/brand.tsx','src/components/action-form.tsx','src/components/ui/primitives.tsx','src/lib/marketplace/trust-types.ts'];
const sources={};for(const file of files){sources[file]=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText.replace(/require\("(\.[^"]+)"\)/g,(_,path)=>'require('+JSON.stringify(posix.join(posix.dirname(file),path))+')');}
for(const [name,file] of Object.entries({react:'react/cjs/react.development.js','react/jsx-runtime':'react/cjs/react-jsx-runtime.development.js','react-dom':'react-dom/cjs/react-dom.development.js','react-dom/client':'react-dom/cjs/react-dom-client.development.js',scheduler:'scheduler/cjs/scheduler.development.js'})){
 const [pkg,...path]=file.split('/');sources[name]=readFileSync(new URL(path.join('/'),'file://'+native.resolve(pkg+'/package.json').replaceAll('\\','/')),'utf8');
}
const provider={id:'provider-fixture',professional_name:'Mariana Silva',company_name:'Histórias em Imagens',category_id:'photographer',category_name:'Fotógrafos',city:'Assis',state:'SP',starting_price:null,cover_path:null,search_date:'2035-11-15',date_availability:'unknown',trust:{rating:null,review_count:0,verified:false}};
const data={text:(search,key)=>search[key]||'',money:value=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value),date:value=>value||''};
const style=prefix=>({__esModule:true,default:new Proxy({},{get:(_,key)=>prefix+'_'+key})});
export function responsiveInteractiveMarkup(search={}){
 const load=categoryLoader({'@/lib/marketplace/data':data,'./portal.module.css':style('portal'),'./growth.module.css':style('growth'),'@/lib/workspace/images':{thumbnailPath:path=>path}});
 const {ProviderFilters,ProviderCard}=load('src/components/marketplace/providers.tsx'),{CompareProvider}=load('src/components/growth/compare-selection.tsx'),{ProviderPreviewSection}=load('src/components/ui/provider-preview-section.tsx');
 const count=Number(search.count||100),rows=Array.from({length:count},(_,id)=>({...provider,id:'provider-'+id}));
 return renderToString(React.createElement(CompareProvider,null,React.createElement('main',{className:'workspace-content'},React.createElement('h1',null,'Fotógrafos para seu evento'),React.createElement(ProviderFilters,{search,city:'Assis',state:'SP',eventDate:'2035-11-15',path:'/interactive'}),React.createElement(ProviderPreviewSection,{variant:"compact",providers:rows,renderCard:p=>React.createElement(ProviderCard,{provider:p,urls:new Map()}),moreHref:'/cliente/explorar/fotografos?city=Assis&state=SP&event_date=2035-11-15&budget=on',moreLabel:'Ver mais fotógrafos →'}))));
}
export const responsiveInteractiveBrowser=`
const sources=${JSON.stringify(sources).replaceAll('<','\\u003c')},cache={},process={env:{NODE_ENV:'development'}};
function require(name){
 if(name==='next/form')return {__esModule:true,default:({children,...props})=>require('react').createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>require('react').createElement('a',{...props,prefetch:undefined},children)};
 if(name==='next/image')return {__esModule:true,default:({src,alt,width,height})=>require('react').createElement('img',{src,alt,width,height})};
 if(name==='next/navigation')return {usePathname:()=>location.pathname,useSearchParams:()=>new URLSearchParams(location.search)};
 if(name==='@/lib/marketplace/data')return {text:(search,key)=>search[key]||'',money:value=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value),date:value=>value||''};
 if(name==='@/lib/workspace/images')return {thumbnailPath:path=>path};
 if(name.startsWith('@/app/'))return new Proxy({},{get:()=>async()=>({})});
 if(name.endsWith('.module.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>(name.includes('growth')?'growth':'portal')+'_'+key})};
 if(name.startsWith('@/'))name='src/'+name.slice(2);
 if(!sources[name])name=['.tsx','.ts'].map(ext=>name+ext).find(file=>sources[file])||name;
 if(cache[name])return cache[name].exports;if(!sources[name])throw Error('Missing interactive fixture module '+name);
 const module={exports:{}};cache[name]=module;new Function('require','module','exports','process',sources[name])(require,module,module.exports,process);return module.exports;
}
const React=require('react'),search=Object.fromEntries(new URLSearchParams(location.search)),provider=${JSON.stringify(provider)},rows=Array.from({length:Number(search.count||100)},(_,id)=>({...provider,id:'provider-'+id}));
const {ProviderFilters,ProviderCard}=require('src/components/marketplace/providers.tsx'),{ProviderPreviewSection}=require('src/components/ui/provider-preview-section.tsx'),{CompareProvider}=require('src/components/growth/compare-selection.tsx');
window.responsiveAudit={issues:[],initial:document.querySelector('#root').innerHTML};
const log=console.error;console.error=(...args)=>{responsiveAudit.issues.push(args.map(String).join(' '));log(...args)};
function Fixture(){const [broken,setBroken]=React.useState(false);responsiveAudit.setBroken=()=>setBroken(true);return React.createElement(CompareProvider,null,React.createElement('main',{className:'workspace-content'},React.createElement('h1',null,'Fotógrafos para seu evento'),React.createElement(ProviderFilters,{search,city:'Assis',state:'SP',eventDate:'2035-11-15',path:'/interactive'}),React.createElement(ProviderPreviewSection,{variant:"compact",providers:rows,renderCard:p=>React.createElement(ProviderCard,{provider:{...p,cover_path:broken?'/missing-photo.webp':null},urls:new Map([['/missing-photo.webp','/missing-photo.webp']])}),moreHref:'/cliente/explorar/fotografos?city=Assis&state=SP&event_date=2035-11-15&budget=on',moreLabel:'Ver mais fotógrafos →'})));}
require('react-dom/client').hydrateRoot(document.querySelector('#root'),React.createElement(Fixture),{onRecoverableError:error=>responsiveAudit.issues.push(error.message)});
`;
