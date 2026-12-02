import {readFileSync} from '../scripts/source-files.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
const native=createRequire(import.meta.url);
function load(file,deps={},env={}){const exports={};const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;vm.runInNewContext(code,{exports,Buffer,Date,URL,console:deps.__console||console,process:{env},Uint8Array,require(name){if(name==='server-only')return {};return name in deps?deps[name]:name==='@/lib/admin-path'?load('src/lib/admin-path.ts'):native(name);}});return exports;}
test('security: production CSP blocks framing, objects and untrusted scripts without unsafe-eval',()=>{
 const {contentSecurityPolicy}=load('src/lib/security-headers.ts');
 const policy=contentSecurityPolicy('fixture-nonce','https://backend.example.test',false);
 assert.match(policy,/script-src 'self' 'nonce-fixture-nonce' 'strict-dynamic'/);
 assert.ok(!policy.includes('unsafe-eval'));assert.match(policy,/frame-ancestors 'none'/);assert.match(policy,/object-src 'none'/);
 assert.match(policy,/connect-src 'self' https:\/\/backend.example.test wss:\/\/backend.example.test/);
 assert.ok(!contentSecurityPolicy('fixture','javascript:unsafe',false).includes('javascript:'));
 // Print documents use system fonts, so no third-party font host is allowed (no reader IP sent to Google).
 assert.ok(!policy.includes('fonts.gstatic.com'));
 assert.ok(!policy.includes('fonts.googleapis.com'));
});
test('security: service-role grant issuance follows verified identity and binds to that session only',async()=>{
 let calls=0;let sent;
 const deps={'@/lib/admin':{CHALLENGE_TTL:600,requireAdminLogin:async()=>({user:{id:'user-a'},sessionId:'session-a'})},'@supabase/supabase-js':{createClient:()=>{calls++;return {rpc:async(name,args)=>{sent={name,args};return {error:null};}};}}};
 const helper=load('src/lib/admin-challenge.ts',deps,{NEXT_PUBLIC_SUPABASE_URL:'https://backend.example.test',SUPABASE_SERVICE_ROLE_KEY:'isolated-fixture-not-a-real-key'});
 assert.equal(await helper.registerAdminChallenge('user-b','session-a'),false);assert.equal(calls,0);
 assert.equal(await helper.registerAdminChallenge('user-a','session-b'),false);assert.equal(calls,0);
 assert.equal(await helper.registerAdminChallenge('user-a','session-a'),true);assert.equal(calls,1);
 assert.equal(sent.name,'decpro_issue_admin_challenge');assert.equal(sent.args.p_user_id,'user-a');assert.equal(sent.args.p_session_id,'session-a');assert.equal(sent.args.p_ttl,600);
 assert.equal(await load('src/lib/admin-challenge.ts',deps).registerAdminChallenge('user-a','session-a'),false);
});
test('security: admin membership query explicitly excludes disabled administrators',async()=>{
 const calls=[];const q={select:()=>q,eq:(field,value)=>{calls.push([field,value]);return q;},maybeSingle:async()=>({data:null,error:null})};
 const admin=load('src/lib/admin.ts',{'@/lib/auth':{},'next/headers':{},'next/navigation':{}});
 await admin.findPlatformAdmin({schema:()=>({from:()=>q})},'user-a');
 assert.ok(calls.some(([field,value])=>field==='user_id'&&value==='user-a'));
 assert.ok(calls.some(([field,value])=>field==='is_admin'&&value===true));
});

test('security: development membership diagnostics contain only a fixed message',async()=>{
 for(const environment of ['development','production']){
  const logs=[];
  const error={code:'42703',message:'private message',details:'private details',hint:'private hint',accessToken:'must-not-log'};
  const q={select:()=>q,eq:()=>q,setHeader:()=>q,maybeSingle:async()=>({data:null,error})};
  const admin=load('src/lib/admin.ts',{'@/lib/auth':{},'next/headers':{},'next/navigation':{},__console:{error:value=>logs.push(value)}},{NODE_ENV:environment});
  const result=await admin.findPlatformAdmin({schema:()=>({from:()=>q})},'fixture-user','must-not-log');
  assert.equal(result.error,error);assert.equal(result.data,null);
  assert.equal(logs.length,environment==='development'?1:0);
  if(logs.length){assert.deepEqual(logs,['Romam: falha ao consultar a permissão administrativa.']);assert.ok(!JSON.stringify(logs).includes('must-not-log'));}
 }
});

test('security: missing administrator flag is reproduced and the additive migration preserves revocations and permissions',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role authenticated;create table platform_admins(user_id uuid primary key);alter table platform_admins enable row level security;grant select on platform_admins to authenticated;create policy admin_self on platform_admins for select to authenticated using(true);insert into platform_admins values('20000000-0000-4000-8000-000000000001');`);
  await assert.rejects(db.query('select user_id,is_admin from platform_admins where is_admin=true'),error=>error.code==='42703');
  const migration=readFileSync(new URL('../supabase/migrations/202610080001_decpro_platform_admin_flag.sql',import.meta.url),'utf8');
  await db.exec(migration);
  assert.equal((await db.query('select is_admin from platform_admins')).rows[0].is_admin,true);
  await db.exec('update platform_admins set is_admin=false');
  await db.exec(migration);
  assert.equal((await db.query('select is_admin from platform_admins')).rows[0].is_admin,false);
  const state=(await db.query(`select c.relrowsecurity as rls,has_table_privilege('authenticated',c.oid,'SELECT') as readable,has_table_privilege('authenticated',c.oid,'UPDATE') as writable,(select count(*)::int from pg_policy where polrelid=c.oid) as policies from pg_class c where c.oid='public.platform_admins'::regclass`)).rows[0];
  assert.deepEqual(state,{rls:true,readable:true,writable:false,policies:1});
 }finally{await db.close();}
});
test('security: production SSR session cookies explicitly require Secure and SameSite=Lax',async()=>{
 let options;
 const server=load('src/lib/supabase/server.ts',{'next/headers':{cookies:async()=>({getAll:()=>[],set:()=>{}})},'@supabase/ssr':{createServerClient:(_url,_key,value)=>{options=value;return {};}}},{NODE_ENV:'production'});
 await server.createClient();assert.equal(options.cookieOptions.secure,true);assert.equal(options.cookieOptions.sameSite,'lax');assert.equal(options.cookieOptions.path,'/');
});
for(const issued of [true,false])test(`security: valid bcrypt answer ${issued?'issues a cookie only after':'cannot issue a cookie without'} database authorization`,async()=>{
 const answer=randomBytes(16).toString('hex');let cookie=false,grant=false;
 const action=load('src/app/daniel/olimbo@@/decpro22/actions.ts',{'next/headers':{cookies:async()=>({delete(){},set(){assert.ok(grant);cookie=true;}})},'next/navigation':{redirect:path=>{throw new Error(`redirect:${path}`);}},'next/cache':{},'@/lib/supabase/server':{},'@/lib/admin':{ADMIN_COOKIE:'test-admin',CHALLENGE_TTL:600,adminCookieOptions:{httpOnly:true},createChallengeToken:()=> 'signed-fixture',requireAdminLogin:async()=>({user:{id:'user-a'},sessionId:'session-a',supabase:{}})},'@/lib/admin-attempts':{takeChallengeAttempt:async()=>true},'@/lib/admin-challenge':{registerAdminChallenge:async()=>{grant=issued;return issued;}}},{ADMIN_SECURITY_ANSWER_HASH:await bcrypt.hash(answer,4),ADMIN_SECURITY_QUESTION:'Fixture question',ADMIN_CHALLENGE_SECRET:randomBytes(32).toString('hex')});
 const data=new FormData();data.set('answer',answer);
 if(issued)await assert.rejects(action.verifyAdmin({},data),/redirect:\/daniel\/olimbo@@\/decpro22$/);else assert.ok((await action.verifyAdmin({},data)).error);
 assert.equal(cookie,issued);
});
test('security: upload decode rejects scripts, SVG, oversized pixels and strips appended polyglot data',async()=>{
 const {optimizeImage}=load('src/lib/workspace/images.ts');
 for(const content of ['<svg xmlns="http://www.w3.org/2000/svg"></svg>','<html>harmless fixture</html>'])await assert.rejects(optimizeImage(Buffer.from(content),'image/png'));
 const huge=await sharp({create:{width:4100,height:4100,channels:3,background:'white'}}).png().toBuffer();
 await assert.rejects(optimizeImage(huge,'image/png'));
 const valid=await sharp({create:{width:50,height:50,channels:3,background:'white'}}).png().toBuffer();
 const appended=Buffer.concat([valid,Buffer.from('<script>harmless-fixture</script>')]);
 const result=await optimizeImage(appended,'image/png');
 assert.equal((await sharp(result.original).metadata()).format,'webp');assert.ok(!result.original.includes(Buffer.from('harmless-fixture')));
});
