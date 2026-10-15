import {readFileSync} from './source-files.mjs';
// Test-only browser fixture: actual portal components and installed React DOM.
// Next routing/auth are adapters here; no account, database or app route is changed.

import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import ts from 'typescript';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { categoryLoader } from './category-preview.mjs';

const native = createRequire(import.meta.url);
const appFiles = [
  'src/components/ui/intent-link.tsx',
  'src/components/marketplace/portal-shell.tsx',
  'src/components/marketplace/chat-window.tsx',
  'src/lib/marketplace/portal-navigation.ts',
  'src/components/growth/compare-selection.tsx',
  'src/components/brand.tsx',
  'src/components/icon.tsx',
];
const sources = Object.fromEntries(appFiles.map(file => [file, ts.transpileModule(readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText]));
for (const [name, file] of Object.entries({
  react: 'react/cjs/react.development.js',
  'react/jsx-runtime': 'react/cjs/react-jsx-runtime.development.js',
  'react-dom': 'react-dom/cjs/react-dom.development.js',
  'react-dom/client': 'react-dom/cjs/react-dom-client.development.js',
  scheduler: 'scheduler/cjs/scheduler.development.js',
})) {
  const [pkg, ...path] = file.split('/');
  sources[name] = readFileSync(new URL(path.join('/'), 'file://' + native.resolve(pkg + '/package.json').replaceAll('\\', '/')), 'utf8');
}

const browser = `
const sources = ${JSON.stringify(sources).replaceAll('<', '\\u003c')};
const cache = {};
const process = {env:{NODE_ENV:'development'}};
const listeners = new Set();
const router = {replace:href=>navigate(href)};
const messages = [{id:'message-fixture',sender_user_id:'client-fixture',content:'Mensagem de teste',created_at:'2026-10-07T12:00:00Z',read_at:null}];
const routeSnapshot = () => location.pathname + location.search;
const subscribeRoute = callback => {listeners.add(callback);return () => listeners.delete(callback)};
function navigate(href) {history.pushState(null,'',href);listeners.forEach(callback => callback())}
addEventListener('popstate', () => listeners.forEach(callback => callback()));
function require(name) {
  if(cache[name])return cache[name].exports;
  if(name==='next/navigation')return {
    usePathname:()=>require('react').useSyncExternalStore(subscribeRoute,routeSnapshot,routeSnapshot).split('?')[0],
    useSearchParams:()=>new URLSearchParams(require('react').useSyncExternalStore(subscribeRoute,routeSnapshot,routeSnapshot).split('?')[1]),
    useRouter:()=>router,
  };
  if(name==='next/form')return {__esModule:true,default:({children,...props})=>require('react').createElement('form',{...props,prefetch:undefined,scroll:undefined},children)};
   if(name==='next/link')return {useLinkStatus:()=>({pending:false}),__esModule:true,default:({children,...props})=>require('react').createElement('a',{...props,prefetch:undefined,onClick:event=>{if(event.button===0&&!event.ctrlKey&&!event.metaKey){event.preventDefault();navigate(props.href)}}},children)};
  if(name==='next/image')return {__esModule:true,default:({src,alt,width,height})=>require('react').createElement('img',{src,alt,width,height})};
  if(name==='@/app/auth/actions')return {logout:async()=>({})};
  if(name==='@/app/conversation-actions')return {messagePage:async()=>messages,markMessagesRead:async()=>{},sendMessage:async()=>({})};
  if(name==='@/lib/supabase/browser')return {browserClient:()=>({auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},channel:()=>{const channel={on:()=>channel,subscribe:()=>channel};return channel},removeChannel:async()=>{}})};
  if(name.endsWith('.module.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>'market_'+key})};
  if(name.startsWith('@/'))name='src/'+name.slice(2);
  if(!sources[name])name=['.ts','.tsx'].map(extension=>name+extension).find(file=>sources[file])||name;
  if(!sources[name])throw Error('Missing fixture module: '+name);
  const module={exports:{}};cache[name]=module;
  new Function('require','module','exports','process',sources[name])(require,module,module.exports,process);
  return module.exports;
}
const React = require('react');
const issues = [];
const initialActive = [...document.querySelectorAll('nav a[aria-current]')].map(a=>a.title);
const initialHTML = document.querySelector('#root').innerHTML;
const error = console.error;
console.error = (...args) => {issues.push(args.map(String).join(' '));error(...args)};
function LegacyLink() {
  const pathname = require('next/navigation').usePathname();
  return React.createElement('a', {href:'/cliente', 'aria-current':pathname==='/cliente'?'page':undefined}, 'Início');
}
const legacy = new URLSearchParams(location.search).has('legacy');
const Shell = require('src/components/marketplace/portal-shell.tsx').PortalShell;
const content = window.portalFixtureChat ? React.createElement(require('src/components/marketplace/chat-window.tsx').ChatWindow,{id:'conversation-fixture',userId:'client-fixture',name:'Empresa de teste',initial:messages}) : React.createElement('h1',null,'Portal fixture');
const element = legacy ? React.createElement(LegacyLink) : React.createElement(Shell, {name:'Cliente de teste',city:'Assis',state:'SP'}, content);
require('react-dom/client').hydrateRoot(document.querySelector('#root'), element, {onRecoverableError:e=>issues.push(e.message)});
window.portalAudit = {issues, initialActive, initialHTML, navigate};
`;

export function portalMarkup(pathname, search = '', chat = false) {
  const load = categoryLoader({
    'next/navigation': { usePathname: () => pathname, useSearchParams: () => new URLSearchParams(search), useRouter: () => ({}) },
    '@/lib/supabase/browser': {}, '@/app/conversation-actions': {},
  });
  const { PortalShell } = load('src/components/marketplace/portal-shell.tsx');
  const content = chat ? React.createElement(load('src/components/marketplace/chat-window.tsx').ChatWindow, {
    id: 'conversation-fixture', userId: 'client-fixture', name: 'Empresa de teste',
    initial: [{ id: 'message-fixture', sender_user_id: 'client-fixture', content: 'Mensagem de teste', created_at: '2026-10-07T12:00:00Z', read_at: null }],
  }) : React.createElement('h1', null, 'Portal fixture');
  return renderToString(React.createElement(PortalShell, { name: 'Cliente de teste', city: 'Assis', state: 'SP' }, content));
}

export function createPortalFixture() {
  return createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/fixture.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(browser); return; }
    if (!url.pathname.startsWith('/cliente')) { res.statusCode = 204; res.end(); return; }
    const source = url.searchParams.get('ssr') || url.pathname;
    const legacy = url.searchParams.has('legacy');
    const chat = url.pathname === '/cliente/conversas/conversa';
    const markup = legacy
      ? renderToString(React.createElement('a', { href: '/cliente', 'aria-current': source === '/cliente' ? 'page' : undefined }, 'Início'))
      : portalMarkup(source, url.searchParams.get('ssrQuery') || url.search, chat);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root">${markup}</div><script>window.portalFixtureChat=${chat}</script><script src="/fixture.js"></script></body></html>`);
  });
}
