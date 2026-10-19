import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from '../scripts/source-files.mjs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {categoryLoader} from '../scripts/category-preview.mjs';
import {fixture,ua,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as;
before(async()=>{({db,rpc,as}=await fixture());await db.exec(`insert into provider_profiles(category_id,professional_name,company_name,city,state,active,owner_user_id) select 'photographer','Maria Silva','Studio '||n,'Assis','SP',true,'${ub}'::uuid from generate_series(1,18) n`);});
after(()=>db?.close());
const args=['photographer','Assis','SP','',false,null,null,'',null,false,'recommended',1,false,null,false];
test('SQL preview returns only two ranked providers with the same total, filters and proof as the full catalogue',async()=>{
 const [full,preview]=await as(customer,async()=>[await rpc('decpro_discover_catalog_providers',args),await rpc('decpro_discover_catalog_preview',args)]);
 assert.equal(full.rows.length,12);assert.equal(preview.rows.length,2);assert.equal(preview.total,full.total);assert.deepEqual(preview.rows,full.rows.slice(0,2));
 assert.equal((await as(customer,()=>rpc('decpro_discover_catalog_providers',args))).rows.length,12,'preview setting must not contaminate later lists');
});
test('preview keeps client authorization, filter validation and anonymous/internal execute boundaries',async()=>{
 await as(ua,()=>assert.rejects(rpc('decpro_discover_catalog_preview',args),/Client identity required/));
 const invalid=[...args];invalid[1]='x'.repeat(101);await as(customer,()=>assert.rejects(rpc('decpro_discover_catalog_preview',invalid),/Invalid discovery filters/));
 assert.equal((await as(customer,()=>rpc('decpro_discover_catalog_providers',args))).rows.length,12);
 await db.exec('set role anon');try{await assert.rejects(rpc('decpro_discover_catalog_preview',args),/permission denied/);}finally{await db.exec('reset role');}
});
test('full public trust enrichment runs twice for a preview and twelve times for a page, not for all candidates',async()=>{
 const original=(await db.query("select prosrc from pg_proc where proname='decpro_provider_trust_internal'")).rows[0].prosrc;
 await db.exec(`create function public.audit_trust_delegate(p_provider uuid) returns jsonb language plpgsql stable security definer set search_path='' as $audit$${original}$audit$;create temporary table trust_calls(provider_id uuid);create or replace function public.decpro_provider_trust_internal(p_provider uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$ begin insert into pg_temp.trust_calls values(p_provider);return public.audit_trust_delegate(p_provider);end $$;`);
 try{await as(customer,()=>rpc('decpro_discover_catalog_preview',args));assert.equal((await db.query('select count(*)::int as n from trust_calls')).rows[0].n,2);await db.exec('truncate trust_calls');await as(customer,()=>rpc('decpro_discover_catalog_providers',args));assert.equal((await db.query('select count(*)::int as n from trust_calls')).rows[0].n,12);}finally{await db.exec(`create or replace function public.decpro_provider_trust_internal(p_provider uuid) returns jsonb language plpgsql stable security definer set search_path='' as $audit$${original}$audit$;drop function public.audit_trust_delegate;`);}
});
test('shared workspace layout authorizes before rendering and serializes only chrome identity',async()=>{
 const w={user:{id:ua},fullName:'João-Pedro',organization:{name:'Ateliê',status:'active'},supabase:{privateToken:'never-serialize',rpc:async()=>({data:{category:null,capabilities:[],fields:[]}})}};
 const load=categoryLoader({'@/lib/auth':{requireIdentity:async()=>w,getWorkspace:async()=>w},'@/lib/marketplace/account':{accountType:async()=> 'decorator'}});
 const node=await load('src/app/(workspace)/layout.tsx').default({children:React.createElement('h1',null,'Conteúdo protegido')});
 const html=renderToStaticMarkup(node);assert.equal((html.match(/data-workspace-frame=/g)||[]).length,1);assert.match(html,/Conteúdo protegido/);assert.ok(!html.includes('never-serialize'));
 const denied=categoryLoader({'@/lib/auth':{requireIdentity:async()=>{throw Error('REDIRECT:/entrar');}},'@/lib/marketplace/account':{}});await assert.rejects(denied('src/app/(workspace)/layout.tsx').default({children:'Private'}),/REDIRECT/);
});
test('page chrome reuses the surrounding frame instead of nesting/remounting another sidebar',()=>{
 const load=categoryLoader(),{WorkspaceFrame,WorkspacePage}=load('src/components/workspace/frame.tsx'),identity={userId:ua,fullName:'João',organizationName:'Ateliê'};
 const html=renderToStaticMarkup(React.createElement(WorkspaceFrame,identity,React.createElement(WorkspacePage,{...identity,title:'Eventos',description:'Agenda'},'Conteúdo')));
 assert.equal((html.match(/data-workspace-frame=/g)||[]).length,1);assert.equal((html.match(/class="sidebar"/g)||[]).length,1);assert.match(html,/<h1>Eventos<\/h1>/);
});
test('list links initially avoid speculative prefetch and keep keyboard/pointer intent handlers',()=>{
 const seen=[],load=categoryLoader({'next/link':{__esModule:true,useLinkStatus:()=>({pending:false}),default:props=>{seen.push(props);return React.createElement('a',{href:props.href},props.children);}}});
 renderToStaticMarkup(React.createElement(load('src/components/ui/intent-link.tsx').IntentLink,{href:'/eventos'},'Eventos'));
 assert.equal(seen[0].prefetch,false);assert.equal(typeof seen[0].onFocus,'function');assert.equal(typeof seen[0].onPointerEnter,'function');
});
test('route skeletons are deterministic, accessible and bounded at mobile widths without a giant spinner',()=>{
 const load=categoryLoader(),Skeleton=load('src/components/ui/route-skeleton.tsx').RouteSkeleton;
 for(const kind of ['dashboard','marketplace','profile','conversation','planning','form']){const a=renderToStaticMarkup(React.createElement(Skeleton,{kind,route:true})),b=renderToStaticMarkup(React.createElement(Skeleton,{kind,route:true}));assert.equal(a,b);assert.match(a,/aria-busy="true"/);assert.match(a,/role="status"/);assert.match(a,/data-route-loading="true"/);assert.ok(!a.includes('<button'));}
});
test('safe small mutations do not invalidate the entire customer layout or perform a duplicate router refresh',()=>{
 const actions=readFileSync('src/app/cliente/actions.ts','utf8').match(/export async function favorite[\s\S]*?(?=export async function)/)[0];
 assert.ok(!actions.includes('revalidatePath("/cliente","layout")'));assert.ok(actions.includes('/cliente/favoritos'));assert.ok(actions.includes('clientIdentity'));
 assert.ok(!readFileSync('src/components/commercial/proposal-editor.tsx','utf8').includes('router.refresh()'));
});
test('private image signing canonicalizes one bounded batch and retains expiry/bucket/client identity',async()=>{
 const requests=[],load=categoryLoader(),client={storage:{from:bucket=>({createSignedUrls:async(paths,ttl)=>{requests.push({bucket,paths,ttl});return {data:[],error:null};}})}};
 await load('src/lib/workspace/signed-images.ts').signedImages(client,'decpro-providers',['b.thumb.webp','a.thumb.webp','b.thumb.webp'],600);
 assert.equal(JSON.stringify(requests[0]),JSON.stringify({bucket:'decpro-providers',paths:['a.thumb.webp','b.thumb.webp'],ttl:600}));
});

test('shared routes keep client/provider access without borrowing organization chrome',async()=>{for(const role of ['client','provider']){const load=categoryLoader({'@/lib/auth':{requireIdentity:async()=>({supabase:{},user:{id:customer}}),getWorkspace:()=>{throw Error('No workspace lookup for this role');}},'@/lib/marketplace/account':{accountType:async()=>role}});const node=await load('src/app/(workspace)/layout.tsx').default({children:'Own guarded content'});assert.equal(node.props.userId,customer);assert.equal(node.props.children,'Own guarded content');}});

test('standalone documents keep one main landmark inside or outside the persistent frame',()=>{const load=categoryLoader(),{WorkspaceFrame,WorkspaceDocument}=load('src/components/workspace/frame.tsx');const content=React.createElement(WorkspaceDocument,{'data-print-workspace':'labels'},'Etiquetas');const standalone=renderToStaticMarkup(content),framed=renderToStaticMarkup(React.createElement(WorkspaceFrame,{userId:ua,fullName:'João',organizationName:'Ateliê'},content));assert.equal((standalone.match(/<main/g)||[]).length,1);assert.equal((framed.match(/<main/g)||[]).length,1);assert.match(framed,/<section data-print-workspace="labels"/);});
