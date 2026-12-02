import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {categoryLoader} from '../scripts/category-preview.mjs';
import {fixture,a,ua,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as,client,provider,quote,contract;
before(async()=>{({db,rpc,as,client}=await fixture());provider=(await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'photographer','Foto','Foto Real','Assis','SP',true,true) returning id",[a])).rows[0].id;});
after(()=>db?.close());
test('accepting the published version immediately commits its value without creating contracts or payments',async()=>{
 const lead=await as(ua,()=>rpc('decpro_save_lead',[a,{title:'Foto',request_id:randomUUID(),client:{id:client},provider_id:provider}]));quote=await as(ua,()=>rpc('decpro_create_proposal',[a,lead,randomUUID()]));
 await as(ua,()=>rpc('decpro_save_and_send_proposal',[a,quote,1,{title:'Foto inicial',items:[{description:'Foto',quantity:1,unit_price:2000}]}]));
 await as(ua,()=>rpc('decpro_revise_proposal',[a,quote,randomUUID()]));await as(ua,()=>rpc('decpro_save_and_send_proposal',[a,quote,2,{title:'Foto aceita',items:[{description:'Foto',quantity:1,unit_price:2500}]}]));
 await as(customer,()=>assert.rejects(rpc('decpro_respond_proposal',[quote,1,'accepted']),/version mismatch/));
 assert.equal((await as(customer,()=>rpc('decpro_client_summary'))).contracted,0);
 await as(customer,()=>rpc('decpro_respond_proposal',[quote,2,'accepted']));
 assert.deepEqual(await as(customer,()=>rpc('decpro_client_summary')),{budget:10000,contracted:2500,paid:0,due:2500,remaining:7500});
 assert.equal((await db.query("select description from commercial_activities where automation_key=$1",['accepted:'+quote+':2'])).rows[0].description,'Acompanhar proposta aceita');
 assert.equal((await db.query('select count(*)::int n from client_contracts')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from contract_payments')).rows[0].n,0);
 const page=await as(customer,()=>rpc('decpro_client_expenses_page'));assert.equal(page.total,1);assert.equal(page.rows[0].total,2500);assert.equal(page.rows[0].title,'Foto aceita');assert.equal(page.rows[0].source_kind,'accepted_proposal');
 await assert.rejects(db.query('update quote_versions set total=1 where quote_id=$1',[quote]),/immutable/);
});
test('a registered contract neither double counts nor loses an accepted expense; it needs no signature',async()=>{
 contract=await as(ua,()=>rpc('decpro_create_managed_contract',[a,{title:'Foto aceita',deposit_type:'fixed',deposit_value:0,payment_model:'single',final_due_date:'2035-11-01'},randomUUID(),quote]));
 assert.equal((await as(customer,()=>rpc('decpro_client_summary'))).contracted,2500);const page=await as(customer,()=>rpc('decpro_client_expenses_page'));assert.equal(page.total,1);
 if((await db.query('select status from client_contracts where id=$1',[contract])).rows[0].status==='proposed'){assert.equal(page.rows[0].id,quote);await as(ua,()=>rpc('decpro_contract_transition',[contract,'confirmed']));}
 assert.equal((await as(customer,()=>rpc('decpro_client_summary'))).contracted,2500);assert.equal((await as(customer,()=>rpc('decpro_client_expenses_page'))).rows[0].id,contract);
});
test('only confirmed payments reduce due; committed budget can become negative',async()=>{
 await db.query('update client_profiles set budget=2000 where user_id=$1',[customer]);await as(customer,()=>rpc('decpro_report_payment',[contract,500,'2026-01-01']));
 let summary=await as(customer,()=>rpc('decpro_client_summary'));assert.equal(summary.paid,0);assert.equal(summary.due,2500);assert.equal(summary.remaining,-500);
 const payment=(await db.query('select id from contract_payments where contract_id=$1',[contract])).rows[0].id;await as(ua,()=>rpc('decpro_confirm_contract_payment',[payment]));summary=await as(customer,()=>rpc('decpro_client_summary'));assert.equal(summary.paid,500);assert.equal(summary.due,2000);assert.equal(summary.remaining,-500);
});
test('breached and completed historical records keep one budget commitment',async()=>{
 await as(ua,()=>rpc('decpro_contract_transition',[contract,'breached']));assert.equal((await as(customer,()=>rpc('decpro_client_expenses_page'))).total,1);assert.equal((await as(customer,()=>rpc('decpro_client_summary'))).contracted,2500);
 await as(ua,()=>rpc('decpro_contract_transition',[contract,'confirmed']));const payment=await as(customer,()=>rpc('decpro_report_payment',[contract,2000,'2026-01-02']));await as(ua,()=>rpc('decpro_confirm_contract_payment',[payment]));
 const page=await as(customer,()=>rpc('decpro_client_expenses_page'));assert.equal(page.total,1);assert.equal(page.rows[0].status,'completed');const summary=await as(customer,()=>rpc('decpro_client_summary'));assert.equal(summary.contracted,2500);assert.equal(summary.paid,2500);assert.equal(summary.due,0);assert.equal(summary.remaining,-500);
});
test('cancelled historical contracts suppress accepted quote commitment; client-only reads isolate data',async()=>{
 await as(ua,()=>rpc('decpro_contract_transition',[contract,'cancelled','2026-11-28T12:00:00Z','Cancelamento solicitado']));assert.equal((await as(customer,()=>rpc('decpro_client_summary'))).contracted,0);const page=await as(customer,()=>rpc('decpro_client_expenses_page'));assert.equal(page.total,1);assert.equal(page.rows[0].status,'cancelled');
 await as(ub,()=>assert.rejects(rpc('decpro_client_expenses_page'),/Client required/));await as(ub,()=>assert.rejects(rpc('decpro_client_summary'),/Client required/));
 assert.deepEqual((await as(customer,()=>rpc('decpro_client_expenses_page',[100000]))).rows,[]);
});

test('accepted expense cards link to the proposal and explain commitment without a signature step',()=>{
 const load=categoryLoader({'@/lib/marketplace/data':{money:String,date:String},'@/components/contracts/contract-detail':{ContractDetail:()=>null}});const {ContractCard,ExpenseSummary}=load('src/components/marketplace/contracts.tsx');
 const html=renderToStaticMarkup(React.createElement(ContractCard,{contract:{id:'accepted-quote',title:'Foto aceita',company_name:'Foto Real',total:2500,paid:0,source_kind:'accepted_proposal'}}));assert.match(html,/Valor comprometido/);assert.match(html,/href="\/cliente\/propostas\/accepted-quote"/);assert.doesNotMatch(html,/assinar|contrato|Rascunho/i);
 const summary=renderToStaticMarkup(React.createElement(ExpenseSummary,{summary:{budget:2000,contracted:2500,paid:0,due:2500,remaining:-500}}));assert.match(summary,/Comprometido/);assert.match(summary,/Orçamento disponível/);assert.match(summary,/-500/);
});
test('expense DTOs cannot leak another client and are unavailable anonymously',async()=>{
 const stranger=randomUUID();await db.query("insert into auth.users(id,email) values($1,'stranger@example.test')",[stranger]);await db.query("insert into decpro_accounts values($1,'client',now())",[stranger]);await db.query("insert into client_profiles(user_id,full_name,phone,city,state,budget) values($1,'Other','11999999999','Assis','SP',9000)",[stranger]);
 assert.deepEqual((await as(stranger,()=>rpc('decpro_client_expenses_page'))).rows,[]);assert.equal((await as(stranger,()=>rpc('decpro_client_summary'))).contracted,0);await db.exec('set role anon');try{await assert.rejects(rpc('decpro_client_expenses_page'),/permission denied/);}finally{await db.exec('reset role');}
});

test('upgrade preserves historical tasks assigned to a former teammate and restricts expense RPCs',async()=>{
 const legacy=await fixture({through:'202611280002_romam_message_read_sides.sql'});
 try {
  await legacy.db.query('insert into organization_members(organization_id,user_id) values($1,$2)',[a,ub]);
  const task=(await legacy.db.query("insert into event_tasks(organization_id,event_id,title,description,origin,automation_key,assigned_user_id) values($1,$2,'Gerar contrato da proposta aceita','Gerar contrato da proposta aceita','automation',$3,$4) returning id",[a,legacy.event,'accepted:'+randomUUID()+':1',ub])).rows[0].id;
  await legacy.db.query('delete from organization_members where organization_id=$1 and user_id=$2',[a,ub]);
  const before=(await legacy.db.query('select * from event_tasks where id=$1',[task])).rows[0];
  const {readFileSync}=await import('../scripts/source-files.mjs');
  await legacy.db.exec(readFileSync(new URL('../supabase/migrations/202611280003_romam_proposal_expenses.sql',import.meta.url),'utf8'));
  assert.deepEqual((await legacy.db.query('select * from event_tasks where id=$1',[task])).rows[0],before);
  assert.match((await legacy.db.query("select prosrc from pg_proc where oid='public.decpro_planning_action_automation()'::regprocedure")).rows[0].prosrc,/Acompanhar proposta aceita/);
  for(const signature of ['public.decpro_client_expenses()','public.decpro_client_expenses_page(integer)']){
   const permissions=(await legacy.db.query("select has_function_privilege('anon',$1,'execute') anon,has_function_privilege('service_role',$1,'execute') service,has_function_privilege('authenticated',$1,'execute') authenticated",[signature])).rows[0];assert.deepEqual(permissions,{anon:false,service:false,authenticated:true});
  }
 } finally {await legacy.db.close();}
});
