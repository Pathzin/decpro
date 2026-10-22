// Inspect/apply/rollback only an ephemeral PostgreSQL database built from repo.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fixture} from '../tests/macrophase-fixture.mjs';
const names=['202610200001_decpro_public_discovery.sql','202610200002_decpro_public_services.sql','202610200003_decpro_client_requests.sql','202610200004_decpro_contract_supplier_sync.sql'];
const {db}=await fixture({through:'202610170005_decpro_category_proposals.sql'});
try{
 const policies=async()=>(await db.query('select polrelid,polname,polcmd,polpermissive,polroles::text,pg_get_expr(polqual,polrelid) as predicate,pg_get_expr(polwithcheck,polrelid) as check_predicate from pg_policy order by polrelid,polname')).rows;
 const functions=async()=>(await db.query("select oid,pronamespace::regnamespace::text as schema,proname,proacl::text,prosrc from pg_proc where pronamespace in ('public'::regnamespace,'decpro_private'::regnamespace) order by oid")).rows;
 const data=async()=>(await db.query("select 'organizations' as kind,id::text as id,name as label from organizations union all select 'events',id::text,name from events union all select 'clients',id::text,full_name from clients order by kind,id")).rows;
 const originalPolicies=await policies(),originalData=await data(),results=[];
 const retained=['public.decpro_public_search(text,text,text,text,integer)','public.decpro_public_profile(text,integer)','public.decpro_refresh_contract(uuid)'];
 const identity=async()=>(await db.query('select oid::text,proacl::text,prosecdef,proconfig from pg_proc where oid=any($1::regprocedure[]) order by oid',[retained])).rows;
 const beforeIdentity=await identity();
 for(const name of names){const sql=readFileSync('supabase/migrations/'+name,'utf8'),before=await functions();await db.exec(sql.replace(/commit;\s*$/i,'rollback;'));assert.deepEqual(await functions(),before,'transaction rollback '+name);assert.deepEqual(await data(),originalData);await db.exec(sql);assert.deepEqual(await policies(),originalPolicies);assert.deepEqual(await data(),originalData);results.push({name,localTransactionRollback:true,appliedLocally:true,existingDataPreserved:true,rlsUnchanged:true});}
 assert.deepEqual(await identity(),beforeIdentity);
 const signatures=['public.decpro_public_discovery(text,text,text,text,integer,text)','public.decpro_provider_public_services(uuid)','public.decpro_save_public_services(uuid,jsonb,jsonb,text)','public.decpro_client_requests_page(integer)','public.decpro_refresh_contract(uuid)','decpro_private.profile_without_public_services(text,integer)'];
 const acl=[];for(const signature of signatures){const rights=(await db.query("select has_function_privilege('anon',$1,'execute') anon,has_function_privilege('authenticated',$1,'execute') authenticated,has_function_privilege('service_role',$1,'execute') service_role",[signature])).rows[0];acl.push({signature,...rights});}
 assert.equal(acl[0].anon,true);assert.equal(acl[0].authenticated,true);for(const row of acl.slice(1)){assert.equal(row.anon,false);assert.equal(row.service_role,false);}for(const row of acl.slice(1,4))assert.equal(row.authenticated,true);for(const row of acl.slice(4))assert.equal(row.authenticated,false);
 const index=(await db.query("select indexname,indexdef from pg_indexes where indexname='decpro_client_requests_page'")).rows;assert.equal(index.length,1);
 mkdirSync('docs/audits/decpro2-04',{recursive:true});writeFileSync('docs/audits/decpro2-04/migrations.json',JSON.stringify({environment:'ephemeral PGlite; baseline through 202610170005',remoteChecked:false,remoteChanges:false,results,retainedIdentityAndACL:true,policies:originalPolicies.length,acl,index},null,2)+'\n');console.log(JSON.stringify({migrations:results.length,transactionRollbacks:results.length,rlsUnchanged:true,retainedIdentityAndACL:true}));
}finally{await db.close();}
