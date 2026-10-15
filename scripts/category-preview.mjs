import {readFileSync,existsSync} from './source-files.mjs';
// Isolated render of actual components using a supplied database catalog.

import {createRequire} from 'node:module';
import {posix} from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const native=createRequire(import.meta.url);
export function categoryLoader(dependencies={}) {
 const cache=new Map();
 function load(file) {
  if(cache.has(file))return cache.get(file);
  const exports={};cache.set(file,exports);
  const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  vm.runInNewContext(code,{exports,Date,Intl,URL,URLSearchParams,Map,Set,Object,process:{env:{}},require(name){
   if(name in dependencies)return dependencies[name];
   if(name==='server-only')return {};
   if(name==='next/form')return {__esModule:true,default:({children,...props})=>React.createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>React.createElement('a',{...props,prefetch:undefined},children)};
   if(name==='next/image')return {__esModule:true,default:({src,alt,width,height})=>React.createElement('img',{src,alt,width,height})};
   if(name==='next/navigation')return {usePathname:()=>'/cliente/explorar',useSearchParams:()=>new URLSearchParams(),useRouter:()=>({push(){},replace(){}})};
   if(name.endsWith('.module.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>(name.includes('category-discovery')?'category':name.includes('dashboard')?'clientdashboard':name.includes('wizard')?'wizard':name.includes('admin')?'admin':'market')+'_'+key})};
   if(name.startsWith('@/app/'))return new Proxy({},{get:()=>async()=>({})});
   if(name.startsWith('@/')||name.startsWith('./')){const path=name.startsWith('@/')?'src/'+name.slice(2):posix.join(posix.dirname(file),name);return load(['.tsx','.ts'].map(extension=>path+extension).find(existsSync));}
   return native(name);
  }},{filename:file});return exports;
 }
 return load;
}
export async function renderCategoryPreview(kind,categories) {
 let stateIndex=0;
 const hookReact={...React,useState(value){const next=typeof value==='function'?value():value;return [kind==='wizard'&&stateIndex++===1?3:next,()=>{}];},useTransition:()=>[false,()=>{}]};
 const deps={
  ...(kind==='wizard'?{react:hookReact}:{}),
  '@/components/action-form':{ActionForm:({children})=>React.createElement('form',null,children)},
  '@/lib/marketplace/data':{text:(search,key)=>search[key]||'',page:()=>1,money:value=>String(value),images:async()=>new Map(),rpc:async()=>[],date:value=>value},
  '@/lib/workspace/images':{thumbnailPath:path=>path},
  '@/components/events/recommendations':{Recommendations:()=>React.createElement('p',null,'Sugestões somente para a categoria pendente')},
 };
 const load=categoryLoader(deps),el=React.createElement;
 const {CategoryDiscovery}=load('src/components/marketplace/category-discovery.tsx');
 let content=el(CategoryDiscovery,{categories,featured:kind==='featured',search:kind==='search'?{q:'salão',city:'Assis',state:'SP'}:{}});
 if(kind==='wizard')content=load('src/components/events/event-wizard.tsx').EventWizard({categories:categories.map(category=>({...category,name:category.display_name||category.name})),options:[],eventId:null,requestId:'fixture'});
 if(kind==='empty'||kind==='filters') {const {ProviderFilters,ProviderGrid}=load('src/components/marketplace/providers.tsx');content=el(React.Fragment,null,content,el(ProviderFilters,{search:{sort:'recommended'},city:'Assis',state:'SP'}),el(ProviderGrid,{rows:[],urls:new Map()}));}
 if(kind==='provider') {
  const supabase={from(){const query={select:()=>query,order:()=>query,eq:()=>query,range:async(from,to)=>({data:categories.slice(from,to+1),error:null})};return query;}};
  content=await load('src/components/marketplace/provider-editor.tsx').ProviderEditor({supabase,provider:null});
 }
 return renderToStaticMarkup(el(load('src/components/marketplace/portal-shell.tsx').PortalShell,{name:'Cliente de teste',city:'Assis',state:'SP'},content));
}
