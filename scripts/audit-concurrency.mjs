import {readFileSync} from './source-files.mjs';
// Real multi-backend PostgreSQL tests, exclusively in a new local temporary
// cluster. No remote URL, existing database, real user or production data used.
import { spawn, spawnSync } from 'node:child_process';
import {mkdtempSync,writeFileSync,unlinkSync} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';
const bin=process.argv[process.argv.indexOf('--bin')+1];
if(!process.argv.includes('--bin')||!bin)throw new Error('Provide --bin pointing to a trusted local PostgreSQL binary directory');
const root=mkdtempSync(join(tmpdir(),'decpro-security-pg-'));
const directory=join(root,'data'),passwordFile=join(root,'password');
const password=randomBytes(32).toString('hex');writeFileSync(passwordFile,password);
const portProbe=createServer();await new Promise(resolve=>portProbe.listen(0,'127.0.0.1',resolve));const port=portProbe.address().port;await new Promise(resolve=>portProbe.close(resolve));
const env={...process.env,PGPASSWORD:password,PGHOST:'127.0.0.1',PGPORT:String(port),PGUSER:'audit_owner',PGDATABASE:'postgres'};
const executable=name=>join(bin,process.platform==='win32'?`${name}.exe`:name);
const psqlArgs=['-X','-q','-t','-A','-v','ON_ERROR_STOP=1'];
function run(name,args,extra={}){const result=spawnSync(executable(name),args,{encoding:'utf8',env,windowsHide:true,...extra});if(result.status!==0)throw new Error(`${name} failed in isolated fixture (exit ${result.status}); no remote database was used`);return result.stdout?.trim()||'';}
const sql=query=>run('psql',[...psqlArgs,'-c',query]);
function client(query,name){const child=spawn(executable('psql'),[...psqlArgs,'-c',query],{env:{...env,PGAPPNAME:name},windowsHide:true});let output='',error='';child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>error+=x);return new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',code=>resolve({code,output,error}));});}
const ids={a:'10000000-0000-4000-8000-000000000001',b:'10000000-0000-4000-8000-000000000002',ua:'20000000-0000-4000-8000-000000000001',ub:'20000000-0000-4000-8000-000000000002'};
const user=`set role authenticated;select set_config('request.jwt.claim.sub','${ids.ua}',false);`;
const fixture=readFileSync(new URL('../tests/database.test.mjs',import.meta.url),'utf8').match(/await db\.exec\(`([\s\S]*?)`\);/)[1].replace(/\$\{(a|b|ua|ub)\}/g,(_,name)=>ids[name]);
const cases=[];let started=false;
async function waitFor(name,blocked){for(let n=0;n<60;n++){const found=sql(`select count(*) from pg_stat_activity where application_name='${name}' and ${blocked?"wait_event_type='Lock'":"wait_event='PgSleep'"}`);if(found==='1')return;await new Promise(resolve=>setTimeout(resolve,50));}throw new Error('Expected independent backend barrier not observed');}
try{
 run('initdb',['-D',directory,'-U','audit_owner','--auth=scram-sha-256','--pwfile='+passwordFile,'--encoding=UTF8','--no-locale']);
 run('pg_ctl',['-D',directory,'-l',join(root,'postgres.log'),'-o',`-h 127.0.0.1 -p ${port} -c max_connections=10`,'-w','start'],{stdio:'ignore'});started=true;unlinkSync(passwordFile);
 sql(fixture);
 for(const name of ['202610050001_decpro_operations.sql','202610070001_decpro_scale.sql','202610070002_decpro_admin_throttle.sql','202610070003_decpro_rls_pagination.sql','202610070004_decpro_admin_page.sql','202610070005_decpro_write_limits.sql','202610070006_decpro_admin_console.sql','202610070007_decpro_marketplace.sql','202610070008_decpro_provider_management.sql','202610070009_decpro_security.sql'])run('psql',[...psqlArgs,'-f',join(process.cwd(),'supabase','migrations',name)]);
 const clientId=sql(`insert into clients(organization_id,full_name,phone) values('${ids.a}','Concurrency fixture','11999999999') returning id`);
 const event=sql(`insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values('${ids.a}','${clientId}','Fixture','Fixture','Casamento','2029-10-17','Fixture') returning id`);
 const item=sql(`insert into inventory_items(organization_id,name,category,total_quantity,rental_price) values('${ids.a}','Fixture','Test',20,1) returning id`);
 const reserve=`insert into inventory_reservations(organization_id,event_id,inventory_item_id,quantity,start_date,end_date) values('${ids.a}','${event}','${item}',15,'2029-10-17','2029-10-17');`;
 async function race(first,second,name){const a=client(`begin isolation level read committed;${user}${first}select pg_sleep(1.5);commit;`,`${name}-a`);await waitFor(`${name}-a`,false);const b=client(`begin isolation level read committed;${user}${second}commit;`,`${name}-b`);await waitFor(`${name}-b`,true);const result=await Promise.all([a,b]);assert.equal(result[0].code,0);assert.notEqual(result[1].code,0);assert.match(result[1].error,/Insufficient inventory|below existing reservations/);cases.push({name,independentBackends:true,lockWaitObserved:true,winnerCommitted:true,loserRejected:true});}
 await race(reserve,reserve,'reserve-vs-reserve');assert.equal(sql(`select sum(quantity) from inventory_reservations where inventory_item_id='${item}'`),'15');
 sql(`delete from inventory_reservations where inventory_item_id='${item}'`);
 await race(reserve,`update inventory_items set total_quantity=10 where id='${item}';`,'reserve-vs-capacity');assert.equal(sql(`select total_quantity from inventory_items where id='${item}'`),'20');
 sql(`delete from inventory_reservations where inventory_item_id='${item}'`);
 await race(`update inventory_items set total_quantity=10 where id='${item}';`,reserve,'capacity-vs-reserve');assert.equal(sql(`select count(*) from inventory_reservations where inventory_item_id='${item}'`),'0');
 const report={database:sql('show server_version'),scope:'New temporary loopback-only cluster; actual migrations 001–009; READ COMMITTED',cases};
 writeFileSync('docs/SECURITY-CONCURRENCY.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{if(started)run('pg_ctl',['-D',directory,'-m','fast','-w','stop'],{stdio:'ignore'});}
