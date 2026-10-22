// Isolated PGlite only. Does not load .env or connect to Supabase.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fixture,ub} from '../tests/macrophase-fixture.mjs';
const {db,rpc}=await fixture({through:'202610200001_decpro_public_discovery.sql'});
try{
 await db.query(`insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,description,city,state,active,public_discovery,public_slug,starting_price)
 select $1,'photographer','Pessoa QA '||n,'Empresa QA '||lpad(n::text,4,'0'),'Fotografia de casamento e retratos',case when n%2=0 then 'Assis' else 'Marilia' end,'SP',true,true,'capacidade-qa-'||n,n*10 from generate_series(1,5000) n`,[ub]);
 await db.exec('analyze public.provider_profiles;analyze public.provider_service_areas');
 const policies=(await db.query('select polrelid::regclass::text as table_name,polname,pg_get_expr(polqual,polrelid) as predicate from pg_policy order by 1,2')).rows;
 const indexes=(await db.query("select indexname,indexdef from pg_indexes where tablename in ('provider_profiles','provider_service_areas','provider_portfolio','provider_reviews') order by indexname")).rows;
 await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)");
 const cases=[];
 for(const [name,args,total] of [['all',['','','','',1,'name'],5000],['service-region',['casamento','photographer','Assis','SP',1,'price_asc'],2500],['last-page',['','','','',417,'newest'],5000],['empty',['inexistente','','','',1,'name'],0]]){
  const timings=[];let result;
  for(let n=0;n<3;n++){const start=performance.now();result=await rpc('decpro_public_discovery',args);timings.push(Math.round(performance.now()-start));assert.equal(result.total,total);assert.ok(result.rows.length<=12);}
  cases.push({name,total:result.total,pageRows:result.rows.length,milliseconds:timings});
 }
 await db.exec('reset role');
 const report={environment:'local PGlite/WASM; not a Supabase production benchmark',providers:5000,cases,indexes,rlsPolicies:policies.length,remoteChanges:false};
 mkdirSync('docs/audits/decpro2-02',{recursive:true});writeFileSync('docs/audits/decpro2-02/discovery-capacity.json',JSON.stringify(report,null,2));console.log(JSON.stringify({providers:5000,cases}));
}finally{await db.close();}
