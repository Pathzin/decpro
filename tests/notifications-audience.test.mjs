import {readFileSync} from '../scripts/source-files.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {createRequire} from 'node:module';import ts from 'typescript';
const require=createRequire(import.meta.url);const React=require('react');const jsx=require('react/jsx-runtime');const {renderToStaticMarkup}=require('react-dom/server');
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
// Render the real notification center with framework imports stubbed, so copy can be checked per audience.
function loadNotifications(){const exports={};const stubs={'react/jsx-runtime':jsx,'next/link':{__esModule:true,default:({href,children,...rest})=>React.createElement('a',{href,...rest},children)},'@/components/action-form':{ActionForm:({children,submitLabel})=>React.createElement('form',null,children,React.createElement('button',null,submitLabel))},'@/app/notification-actions':{},'./growth.module.css':{__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})}};
 const p='src/components/growth/notifications.tsx';vm.runInNewContext(ts.transpileModule(source(p),{fileName:p,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:id=>stubs[id]??{}});return exports.Notifications;}
const Notifications=loadNotifications();
const row={id:'n1',title:'Seu evento está próximo',category:'planning',due_at:'2026-12-01T12:00:00Z',event_id:'e1'};
const render=(data,client)=>renderToStaticMarkup(React.createElement(Notifications,{data:{total:data.length,unread:data.length,preferences:{},rows:data},client}));

test('provider inbox speaks about the client event while the client keeps the original copy',()=>{
 const provider=render([row,{...row,id:'n2',title:'Parceiro vinculado ao seu evento'}],false);
 assert.match(provider,/Evento do cliente está próximo/);assert.match(provider,/Parceiro vinculado ao evento do cliente/);assert.doesNotMatch(provider,/[Ss]eu evento/);
 assert.match(provider,/dos seus eventos contratados/);
 const client=render([row],true);
 assert.match(client,/Seu evento está próximo/);assert.match(client,/lembretes do seu evento em um só lugar/);assert.doesNotMatch(client,/evento do cliente/);
});
test('empty states keep a clear audience-specific message',()=>{
 assert.match(render([],false),/prazo de evento contratado se aproximar/);
 assert.match(render([],true),/Quando um profissional responder/);
});
