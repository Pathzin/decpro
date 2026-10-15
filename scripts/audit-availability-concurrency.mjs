import {readFileSync} from './source-files.mjs';
// Independent PostgreSQL backends in a NEW disposable local cluster only.
// No application environment file or remote database is accessed.
import { spawn, spawnSync } from 'node:child_process';
import {mkdtempSync,readdirSync,writeFileSync,unlinkSync} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';
const index=process.argv.indexOf('--bin'),bin=process.argv[index+1];
if(index<0||!bin)throw new Error('Provide --bin for trusted local PostgreSQL executables');
const root=mkdtempSync(join(tmpdir(),'decpro-availability-pg-')),directory=join(root,'data'),passwordFile=join(root,'password');
const password=randomBytes(32).toString('hex');writeFileSync(passwordFile,password);
const probe=createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
const env={...process.env,PGPASSWORD:password,PGHOST:'127.0.0.1',PGPORT:String(port),PGUSER:'audit_owner',PGDATABASE:'postgres'};
const executable=name=>join(bin,process.platform==='win32'?`${name}.exe`:name),args=['-X','-q','-t','-A','-v','ON_ERROR_STOP=1'];
function run(name,arguments_,options={}){const r=spawnSync(executable(name),arguments_,{encoding:'utf8',env,windowsHide:true,...options});if(r.status!==0)throw new Error(`${name}: ${r.stderr?.slice(-3000)}`);return r.stdout?.trim()||'';}
const sql=query=>run('psql',[...args,'-c',query]);
function client(query,name){const child=spawn(executable('psql'),[...args,'-c',query],{env:{...env,PGAPPNAME:name},windowsHide:true});let output='',error='';child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>error+=x);return new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',code=>resolve({code,output,error}));});}
const ids={a:'10000000-0000-4000-8000-000000000001',b:'10000000-0000-4000-8000-000000000002',ua:'20000000-0000-4000-8000-000000000001',ub:'20000000-0000-4000-8000-000000000002'};
const user=`set role authenticated;set request.jwt.claim.sub='${ids.ua}';`;
const fixture=readFileSync(new URL('../tests/database.test.mjs',import.meta.url),'utf8').match(/await db\.exec\(`([\s\S]*?)`\);/)[1].replace(/\$\{(a|b|ua|ub)\}/g,(_,k)=>ids[k]);
const cases=[];let started=false;
async function barrier(name,blocked){for(let n=0;n<80;n++){const found=sql(`select count(*) from pg_stat_activity where application_name='${name}' and ${blocked?"wait_event_type='Lock'":"wait_event='PgSleep'"}`);if(found==='1')return;await new Promise(resolve=>setTimeout(resolve,30));}throw new Error('Independent backend lock barrier not observed');}
async function race(first,second,name){const firstRun=client(`begin isolation level read committed;${user}${first}select pg_sleep(1.5);commit;`,name+'-a');await barrier(name+'-a',false);const secondRun=client(`begin isolation level read committed;${user}${second}commit;`,name+'-b');await barrier(name+'-b',true);const results=await Promise.all([firstRun,secondRun]);assert.equal(results[0].code,0,results[0].error);assert.notEqual(results[1].code,0);assert.match(results[1].error,/Provider date capacity exceeded|Schedule conflicts|Table capacity exceeded|Insufficient inventory capacity/);cases.push({name,independentBackends:2,secondBlocked:true,secondRejected:true});}
try{
 run('initdb',['-D',directory,'-U','audit_owner','--auth=scram-sha-256','--pwfile='+passwordFile,'--encoding=UTF8','--no-locale']);
 run('pg_ctl',['-D',directory,'-l',join(root,'postgres.log'),'-o',`-h 127.0.0.1 -p ${port} -c max_connections=10`,'-w','start'],{stdio:'ignore'});started=true;unlinkSync(passwordFile);
 sql(fixture);for(const file of readdirSync('supabase/migrations').filter(n=>n.endsWith('.sql')).sort())run('psql',[...args,'-f',join(process.cwd(),'supabase','migrations',file)]);
 const provider=sql(`insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,schedule_enabled) values('${ids.a}','decorator','Fixture','Fixture','Assis','SP',true,true) returning id`);
 const customer=sql(`insert into clients(organization_id,full_name) values('${ids.a}','Fixture client') returning id`);
 const event=date=>sql(`insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values('${ids.a}','${customer}','Fixture','Fixture','Casamento','${date}','Fixture') returning id`);
 const first=event('2035-11-14'),second=event('2035-11-14');
 await race(`update events set status='confirmado' where id='${first}';`,`update events set status='confirmado' where id='${second}';`,'two-events');
 assert.equal(sql(`select count(*) from events where event_date='2035-11-14' and status='confirmado'`),'1');
 const third=event('2035-12-01');
 const data=JSON.stringify({client_id:customer,event_id:third,title:'Fixture',total:'1000',deposit_type:'fixed',deposit_value:'0',payment_model:'single',final_due_date:'2035-11-01',activate:true});
 await race(`select decpro_create_managed_contract('${ids.a}','${data}'::jsonb,'60000000-0000-4000-8000-000000000001');`,`select decpro_set_provider_block('${provider}','2035-12-01','other');`,'contract-versus-block');
 const fourth=event('2035-12-02');
 await race(`select decpro_set_provider_block('${provider}','2035-12-02','vacation');`,`update events set status='confirmado' where id='${fourth}';`,'block-versus-event');
 const fifth=event('2035-12-03');
 const thirdData=JSON.stringify({client_id:customer,event_id:fifth,title:'Fixture',total:'1000',deposit_type:'fixed',deposit_value:'0',payment_model:'single',final_due_date:'2035-11-01',activate:false});
 const draft=sql(`${user}select decpro_create_managed_contract('${ids.a}','${thirdData}'::jsonb,'60000000-0000-4000-8000-000000000002')`);
 await race(`select decpro_set_provider_block('${provider}','2035-12-03','other');`,`select decpro_contract_transition('${draft}','confirmed');`,'block-versus-contract-activation');
 const sixth=event('2035-12-04'),seventh=event('2035-12-04');
 const createDraft=(eventId,key)=>sql(`${user}select decpro_create_managed_contract('${ids.a}','${JSON.stringify({client_id:customer,event_id:eventId,title:'Fixture',total:'1000',deposit_type:'fixed',deposit_value:'0',payment_model:'single',final_due_date:'2035-11-01',activate:false})}'::jsonb,'60000000-0000-4000-8000-${key}')`);
 const draftA=createDraft(sixth,'000000000003'),draftB=createDraft(seventh,'000000000004');
 await race(`select decpro_contract_transition('${draftA}','confirmed');`,`select decpro_contract_transition('${draftB}','confirmed');`,'two-contract-confirmations');
 // Same event row serializes guest INSERT, movements and capacity changes.
 const seatEvent=event('2035-12-05');
 const table=sql(`${user}select decpro_save_event_seating('${seatEvent}','table','Concurrent fixture',3)`);
 const addGuest=(name,mesa)=>`select decpro_save_event_guest('${seatEvent}','${JSON.stringify({full_name:name,companions:1,table_id:mesa})}'::jsonb);`;
 await race(addGuest('First guest',table),addGuest('Second guest',table),'two-guests-one-table');
 assert.equal(sql(`select sum(1+companions) from event_guests where table_id='${table}'`),'2');
 const unseatedA=sql(`${user}${addGuest('Move A',null)}`),unseatedB=sql(`${user}${addGuest('Move B',null)}`);
 const moveTable=sql(`${user}select decpro_save_event_seating('${seatEvent}','table','Move fixture',3)`);
 await race(`select decpro_move_event_guest('${unseatedA}','${moveTable}');`,`select decpro_move_event_guest('${unseatedB}','${moveTable}');`,'two-guest-movements');
 await race(`select decpro_save_event_seating('${seatEvent}','table','Move fixture',2,'${moveTable}');`,`select decpro_move_event_guest('${unseatedB}','${moveTable}');`,'table-capacity-versus-movement');
 const lastItem=sql(`insert into inventory_items(organization_id,name,category,total_quantity,rental_price) values('${ids.a}','Last inventory unit','Fixture',1,1) returning id`);
 const reserve=eventId=>`insert into inventory_reservations(organization_id,event_id,inventory_item_id,quantity,start_date,end_date) values('${ids.a}','${eventId}','${lastItem}',1,'2035-12-05','2035-12-06');`;
 await race(reserve(seatEvent),reserve(fourth),'last-inventory-unit');
 assert.equal(sql(`select count(*) from inventory_reservations where inventory_item_id='${lastItem}'`),'1');
 async function serializeSuccess(firstQuery,secondQuery,name){
  const firstRun=client(`begin;${user}${firstQuery}select pg_sleep(1.5);commit;`,name+'-a');await barrier(name+'-a',false);
  const secondRun=client(`begin;${user}${secondQuery}commit;`,name+'-b');await barrier(name+'-b',true);
  for(const result of await Promise.all([firstRun,secondRun]))assert.equal(result.code,0,result.error);
  cases.push({name,independentBackends:2,secondBlocked:true,bothCommittedSafely:true});
 }
 const reservation=sql(`select id from inventory_reservations where inventory_item_id='${lastItem}'`),operationKey='70000000-0000-4000-8000-000000000001';
 const scan=`select decpro_move_inventory('${reservation}','picking',1,'${operationKey}');`;
 await serializeSuccess(scan,scan,'simultaneous-double-scan');
 assert.equal(sql(`select progress->>'picking' from inventory_reservations where id='${reservation}'`),'1');
 assert.equal(sql(`select count(*) from inventory_movements where operation_key='${operationKey}'`),'1');
 sql(`${user}select decpro_save_event_site('${seatEvent}','{"slug":"concurrency-fixture","title":"Fixture","privacy":"private"}');select decpro_publish_event_site('${seatEvent}','published');`);
 const rsvpTable=sql(`${user}select decpro_save_event_seating('${seatEvent}','table','RSVP capacity fixture',2)`);
 const guestA=sql(`${user}select decpro_save_event_guest('${seatEvent}','{"full_name":"Guest A","table_id":"${rsvpTable}"}')`),guestB=sql(`${user}select decpro_save_event_guest('${seatEvent}','{"full_name":"Guest B","table_id":"${rsvpTable}"}')`);
 const tokenA=sql(`${user}select decpro_create_guest_invitation('${guestA}',1,false)`),tokenB=sql(`${user}select decpro_create_guest_invitation('${guestB}',1,false)`);
 const answer=token=>`set role anon;set request.jwt.claim.sub='';select decpro_public_rsvp('concurrency-fixture','${token}','confirmed',1);`;
 await serializeSuccess(answer(tokenA),answer(tokenB),'simultaneous-public-rsvp');
 assert.equal(sql(`select count(*) from event_guests where id in ('${guestA}','${guestB}') and rsvp='confirmed' and companions=1`),'2');
 assert.ok(Number(sql(`select coalesce(sum(1+companions),0) from event_guests where table_id='${rsvpTable}' and rsvp<>'declined'`))<=2);
 // Final phase: duplicate contract creation, payment balance and quota races.
 const paymentClient='30000000-0000-4000-8000-000000000002';
 sql(`insert into auth.users(id,email) values('${paymentClient}','concurrency-client@example.test');insert into decpro_accounts(user_id,account_type) values('${paymentClient}','client');insert into client_profiles(user_id,full_name,phone,city,state,budget) values('${paymentClient}','Fixture','11999999999','Assis','SP',10000);update clients set linked_user_id='${paymentClient}' where id='${customer}';`);
 const contractKey='71000000-0000-4000-8000-000000000001';
 const contractData=JSON.stringify({client_id:customer,title:'Final concurrency fixture',total:'1000',deposit_type:'fixed',deposit_value:'0',payment_model:'single',final_due_date:'2035-11-01',service_date:'2035-12-20',activate:true});
 const createContract=`select decpro_create_managed_contract('${ids.a}','${contractData}'::jsonb,'${contractKey}');`;
 await serializeSuccess(createContract,createContract,'simultaneous-contract-creation');
 assert.equal(sql(`select count(*) from client_contracts where creation_key='${contractKey}'`),'1');
 const managed=sql(`select id from client_contracts where creation_key='${contractKey}'`);
 const firstReceipt=`select decpro_record_contract_payment('${managed}',600,current_date,'cash',null,'72000000-0000-4000-8000-000000000001',true);`;
 const secondReceipt=`select decpro_record_contract_payment('${managed}',600,current_date,'cash',null,'72000000-0000-4000-8000-000000000002',true);`;
 const paymentFirst=client(`begin;${user}${firstReceipt}select pg_sleep(1.5);commit;`,'payment-balance-a');await barrier('payment-balance-a',false);
 const paymentSecond=client(`begin;${user}${secondReceipt}commit;`,'payment-balance-b');await barrier('payment-balance-b',true);
 const payments=await Promise.all([paymentFirst,paymentSecond]);assert.equal(payments[0].code,0,payments[0].error);assert.notEqual(payments[1].code,0);assert.match(payments[1].error,/Invalid payment amount or date/);assert.equal(sql(`select sum(amount) from contract_payments where contract_id='${managed}' and status='confirmed'`),'600.00');cases.push({name:'simultaneous-payment-balance',independentBackends:2,secondBlocked:true,secondRejected:true});
 const reported=sql(`set role authenticated;set request.jwt.claim.sub='${paymentClient}';select decpro_record_contract_payment('${managed}',400,current_date,'cash',null,'72000000-0000-4000-8000-000000000003',false);`);
 const confirm=`select decpro_confirm_contract_payment('${reported}',true);`;
 await serializeSuccess(confirm,confirm,'simultaneous-payment-confirmation');
 assert.equal(sql(`select count(*) from transactions where source_payment_id='${reported}'`),'1');assert.equal(sql(`select status from client_contracts where id='${managed}'`),'completed');
 for(let n=0;n<5;n++)assert.equal(sql(`${user}select decpro_take_assist_turn();`),'t');
 await serializeSuccess('select decpro_take_assist_turn();','select decpro_take_assist_turn();','simultaneous-assist-quota');
 assert.equal(sql(`select attempts from decpro_private.assist_usage where scope='user' and subject_id='${ids.ua}'`),'6');
 writeFileSync(join(root,'report.json'),JSON.stringify(cases,null,2));console.log(JSON.stringify({passed:cases.length,cases,localCluster:root},null,2));
}finally{if(started)run('pg_ctl',['-D',directory,'-m','fast','-w','stop'],{stdio:'ignore'});}
