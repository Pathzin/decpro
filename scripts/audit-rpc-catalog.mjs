// Local catalog only. No production connection or user data in output.
import {writeFileSync,mkdirSync} from 'node:fs';import assert from 'node:assert/strict';import {fixture} from '../tests/macrophase-fixture.mjs';
const {db}=await fixture();
try{
 const functions=(await db.query(`select p.proname as name,p.oid::regprocedure::text as signature,p.prosecdef as security_definer,p.proconfig as config,
 has_function_privilege('anon',p.oid,'EXECUTE') as anon,has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated,has_function_privilege('service_role',p.oid,'EXECUTE') as service_role,p.prosrc as body
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' and (p.proname like 'decpro_%' or p.proname like 'admin_%' or p.proname in ('create_organization','select_subscription_plan','is_platform_admin','is_organization_member')) order by p.proname,p.oid`)).rows;
 const rows=functions.map(f=>{
  const validations=[...new Set([...f.body.matchAll(/(?:public\.|decpro_private\.)(decpro_[a-z_]+|admin_[a-z_]+|is_organization_member|is_platform_admin)\s*\(/g)].map(m=>m[1]))];
  const explicitAuth=/auth\.uid\(\)|auth\.jwt\(\)|decpro_assert_platform_admin|decpro_private\.admin_|decpro_can_operate|decpro_manage_provider|decpro_planning_|decpro_contract_|decpro_assist_|decpro_notice_access|decpro_visible_provider/.test(f.body);
  return {signature:f.signature,security:f.security_definer?'DEFINER':'INVOKER',search_path:f.config||[],execute:{anon:f.anon,authenticated:f.authenticated,service_role:f.service_role},validations,explicitIdentityOrDelegation:explicitAuth,review:f.anon?'Anonymous narrow DTO/boolean/quota; manual family review':f.authenticated?'Authenticated; relationship guards and RLS reviewed by family tests':'Internal/SQL owner only',privilegeEscalationRisk:f.security_definer?'Owner privileges; authorization/delegation must remain explicit':'Invoker privileges and RLS'};
 });
 const insecure=functions.filter(f=>f.security_definer&&(f.anon||f.authenticated)&&!(f.config||[]).some(c=>/^search_path=(?:""|)$/.test(c)));
 const tables=(await db.query(`select n.nspname as schema,c.relname as table,c.relrowsecurity as rls,(select count(*)::int from pg_policy where polrelid=c.oid) as policies from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','decpro_private') and c.relkind='r' order by n.nspname,c.relname`)).rows;
 mkdirSync('docs/audits/phase-6-7',{recursive:true});writeFileSync('docs/audits/phase-6-7/rpc-catalog.json',JSON.stringify({scope:'Local complete migration catalog; not remote schema attestation',functions:rows,tables},null,2)+'\n');
 console.log(JSON.stringify({functions:rows.length,anonymous:rows.filter(r=>r.execute.anon).length,authenticated:rows.filter(r=>r.execute.authenticated).length,insecureSearchPaths:insecure.map(f=>f.name),tablesWithoutRls:tables.filter(t=>!t.rls).map(t=>t.table)}));assert.equal(insecure.length,0);
}finally{await db.close();}
