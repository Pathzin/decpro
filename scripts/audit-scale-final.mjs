// Disposable local database. No remote URL, credentials or production records.
import {fixture,a,b,ua} from '../tests/macrophase-fixture.mjs';import assert from 'node:assert/strict';import {writeFileSync,mkdirSync} from 'node:fs';
const {db,event,as}=await fixture();
try{
 const otherClient=(await db.query("insert into clients(organization_id,full_name) values($1,'Scale fixture') returning id",[b])).rows[0].id;
 const otherEvent=(await db.query("insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values($1,$2,'Scale','Scale','Casamento','2035-11-15','Scale') returning id",[b,otherClient])).rows[0].id;
 // Only fixture generation skips row triggers; measured queries retain RLS,
 // indexes, authorization functions and the full deployed schema.
 await db.exec('alter table event_tasks disable trigger user');
 await db.query(`insert into event_tasks(organization_id,event_id,description,title,status,due_date,visibility)
 select case when n%2=0 then $1::uuid else $2::uuid end,case when n%2=0 then $3::uuid else $4::uuid end,'Scale task '||n,'Scale task '||n,'pendente',current_date+(n%365)-30,'client' from generate_series(1,100000) n`,[a,b,event,otherEvent]);
 await db.exec('alter table event_tasks enable trigger user;analyze event_tasks');
 const indexed=await db.query('explain (analyze,buffers,format json) select id from event_tasks where organization_id=$1 and event_id=$2 and status=$3 order by due_date,id limit 24',[a,event,'pendente']);
 let elapsed;const result=await as(ua,async()=>{const start=performance.now();const result=await db.query('select id from event_tasks where organization_id=$1 and event_id=$2 and status=$3 order by due_date,id limit 24',[a,event,'pendente']);elapsed=performance.now()-start;return result;});assert.equal(result.rows.length,24);
 const plan=indexed.rows[0]['QUERY PLAN'][0];assert.match(JSON.stringify(plan),/Index.*Scan/);
 const report={scope:'PGlite local read benchmark; not production capacity certification',rows:100000,tenants:2,fixtureTriggersDisabledOnlyDuringSeed:true,boundedReturnedRows:result.rows.length,pageElapsedMs:Math.round(elapsed),indexedPagePlan:plan,productionLoadTestRequired:true};mkdirSync('docs/audits/phase-6-7',{recursive:true});writeFileSync('docs/audits/phase-6-7/scale.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({rows:100000,returned:result.rows.length,pageElapsedMs:report.pageElapsedMs,indexedPageMs:plan['Execution Time']}));
}finally{await db.close();}
