import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {categoryLoader} from '../scripts/category-preview.mjs';
import {fixture,a,b,ua,ub,customer} from './macrophase-fixture.mjs';
import {signedLifecycle} from '../scripts/test-contract-lifecycle.mjs';
const code=(file,deps={},globals={})=>{const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:n=>deps[n]||{},FormData,AbortSignal,Buffer,URL,process:{env:{}},...globals});return exports;};
const form=values=>{const f=new FormData();for(const[k,v]of Object.entries(values))f.set(k,v);return f;};
const input=categoryLoader()('src/lib/contracts/form-input.ts');
const pagination=categoryLoader()('src/lib/admin-pagination.ts');
const assistInput=categoryLoader()('src/lib/assist/input.ts');
const key=n=>'81000000-0000-4000-8000-'+String(n).padStart(12,'0');

test('financial actions reject valid prefixes with extra date/amount/identity/hash bytes before any RPC',async()=>{
  let calls=0;
  const w={organization:{id:a},supabase:{rpc:async()=>{calls++;return {data:ua,error:null};}}};
  const actions=code('src/app/contratos/actions.ts',{'@/lib/contracts/form-input':input,'@/lib/auth':{requireIdentity:async()=>w},'@/lib/marketplace/data':{clientIdentity:async()=>w},'@/lib/workspace/access':{requireActiveWorkspace:async()=>w},'@/lib/marketplace/demo':{demoMutationError:()=>null},'@/lib/workspace/validation':{uuid:s=>/^[a-f0-9-]{36}$/.test(s),validDate:s=>/^\d{4}-\d{2}-\d{2}$/.test(s)}});
  const receipt={contract_id:ua,request_key:ub,amount:'10.00',payment_date:'2026-01-01',manual:'yes'};
  for(const patch of [{contract_id:ua+'extra'},{amount:'0'.repeat(18)+'10garbage'},{payment_date:'2026-01-01garbage'}])assert.ok((await actions.recordContractReceipt({},form({...receipt,...patch}))).error);
  for(const [action,data]of [
    ['addContractInstallment',{contract_id:ua,amount:'10',due_date:'2035-01-01junk'}],
    ['changeContractDue',{contract_id:ua,days_before:'12345'}],
    ['changeContractState',{contract_id:ua,status:'cancelled',date:'2035-01-01junk'}],
    ['confirmReceipt',{payment_id:ua+'extra',confirm:'yes'}],
    ['createManagedContract',{request_key:ua+'extra'}],
    ['contractSignatureAction',{contract_id:ua,hash:'f'.repeat(64)+'extra',operation:'send',confirm:'yes'}],
    ['attachContractImage',{contract_id:ua+'extra'}],
  ])assert.ok((await actions[action]({},form(data))).error,action);
  assert.equal(calls,0);
});

test('contract inputs preserve exact financial text and reject duplicate/file fields',()=>{
  const f=form({contract_id:ua,amount:'1234.56',payment_date:'2026-01-01',notes:'Conferido'});
  assert.equal(input.validContractForm(f),true);assert.equal(f.get('amount'),'1234.56');
  f.append('amount','1');assert.equal(input.validContractForm(f),false);
  assert.equal(input.validContractForm(form({notes:'x'.repeat(4001)})),false);
  const file=form({contract_id:ua});file.set('amount',new Blob(['10']),'amount.txt');assert.equal(input.validContractForm(file),false);
});

test('failed form restore preserves distinct repeated FAQs, unchecked sections and select values',()=>{
  class Input{constructor(name,value,type='text'){Object.assign(this,{name,value,type,checked:false,disabled:false});}}
  class Textarea extends Input{} class Select extends Input{}
  const fields=[new Input('faq_question','reset'),new Input('faq_answer','reset'),new Input('faq_question','reset'),new Input('faq_answer','reset'),new Textarea('story','reset'),new Select('template','classic'),new Input('sections','gallery','checkbox'),new Input('sections','rsvp','checkbox'),new Input('image','untouched','file')];
  const f=new FormData();f.append('faq_question','Quando?');f.append('faq_answer','Às 18h');f.append('faq_question','Onde?');f.append('faq_answer','No jardim');f.set('story','Nossa história');f.set('template','romantic');f.append('sections','rsvp');
  code('src/lib/forms/restore-values.ts',{}, {HTMLInputElement:Input,HTMLTextAreaElement:Textarea,HTMLSelectElement:Select}).restoreFormValues({elements:fields},f);
  assert.deepEqual(fields.slice(0,6).map(f=>f.value),['Quando?','Às 18h','Onde?','No jardim','Nossa história','romantic']);assert.equal(fields[6].checked,false);assert.equal(fields[7].checked,true);assert.equal(fields[8].value,'untouched');
});

test('24-row admin queues expose the 25th/49th records and keep other collection filters',()=>{
  assert.equal(pagination.adminPagination(25,{page:'1'},'page',24).pages,2);
  assert.equal(pagination.adminPagination(49,{page:'3'},'page',24).from,49);
  const info=pagination.adminPagination(80,{page:'2',history_page:'3'},'history_page');assert.equal(info.page,3);assert.equal(info.from,51);
  const url=new URL(pagination.adminPageHref('/daniel/olimbo@@/decpro22/financeiro',{page:'2',history_page:'3',status:'pending',q:'Nome & texto'},'history_page',4),'https://fixture.test');
  assert.equal(url.searchParams.get('page'),'2');assert.equal(url.searchParams.get('history_page'),'4');assert.equal(url.searchParams.get('q'),'Nome & texto');assert.equal(url.searchParams.get('status'),'pending');
  assert.equal(pagination.adminPagination(25,{page:'8'},'page',24).from,0);
});

test('real admin Pager renders correct counts and an enabled next link for 25 pending verifications',()=>{
  const {Pager}=categoryLoader()('src/components/admin/admin-collection.tsx');
  const html=renderToStaticMarkup(React.createElement(Pager,{total:25,params:{page:'1',status:'pending'},path:'/daniel/olimbo@@/decpro22/verificacoes',pageSize:24}));
  assert.match(html,/Mostrando 1 a 24 de 25/);assert.match(html,/status=pending/);assert.match(html,/page=2/);assert.match(html,/aria-disabled="false" aria-label="Próxima página"/);
});

test('unavailable private verification asset never renders a dead link or a document-approval checkbox',async()=>{
  const query={select(){return query;},order(){return query;},range:async()=>({data:[],error:null})};
  const w={supabase:{from:()=>query,storage:{from:()=>({createSignedUrls:async()=>({error:null,data:[{path:'private.optimized.webp',signedUrl:null,error:'missing'}]})})}}};
  const row={id:ua,professional_name:'Pessoa QA',company_name:'Empresa QA',category_name:'Categoria QA',document_path:'private.optimized.webp',status:'pending',created_at:'2026-10-20'};
  const deps={'@/lib/admin':{requireAdmin:async()=>w},'@/lib/admin-sensitive':{requireSensitiveAdmin:async()=>w},'@/lib/admin-data':{adminRpc:async()=>({total:1,rows:[row]}),pageNumber:()=>1,value:()=>''},'@/lib/marketplace/data':{date:value=>value}};
  const html=renderToStaticMarkup(await categoryLoader(deps)('src/components/admin/trust-console.tsx').TrustConsole({kind:'verification',params:{}}));
  assert.match(html,/Documento indisponível/);assert.ok(!html.includes('Analisar documento privado'));assert.ok(!html.includes('name="document_checked"'));
});

test('lead summary reads frozen category labels and keeps structured metadata out of prose',()=>{
  const {RequestSummary}=categoryLoader()('src/components/commercial/request-summary.tsx');
  const html=renderToStaticMarkup(React.createElement(RequestSummary,{request:{id:ua,request_data:{service:'Fotografia',guests:0,notes:'Orientação real',service_details:{hours:'4 horas',private:'not displayed'},service_fields:[{key:'hours',label:'Cobertura combinada'}],service_category_id:'internal-category',unknown:'private-metadata'}}}));
  for(const text of ['Fotografia','Cobertura combinada','4 horas','Orientação real','Convidados: 0'])assert.ok(html.includes(text));
  for(const text of ['[object Object]','service_fields','service_category_id','private-metadata','not displayed'])assert.ok(!html.includes(text));
});

test('Assist removes CPF/CNPJ and tokens before a length boundary can cut their pattern',()=>{
  const {minimizeContext}=code('src/lib/assist/provider.ts');const token='f'.repeat(64),cnpj='04.252.011/0001-10';
  const data=minimizeContext({data:{title:'x'.repeat(225)+' '+token,description:cnpj+' 04252011000110',cpf:'52998224725',cnpj:'04252011000110',total:1250}}).data;
  assert.ok(!data.title.includes('ffff'));assert.ok(data.title.includes('[token]'));assert.ok(!data.description.includes('04.252'));assert.ok(!data.description.includes('04252011'));assert.equal(data.cpf,undefined);assert.equal(data.cnpj,undefined);assert.equal(data.total,1250);
});

test('Assist invalid scope/duplicate fields never consume quota or reach a provider',async()=>{
  let calls=0;
  const {askAssist}=code('src/app/assist-actions.ts',{'@/lib/auth':{requireIdentity:async()=>({supabase:{rpc:()=>{calls++;throw Error('Unexpected quota');}}})},'@/lib/assist/input':assistInput,'@/lib/assist/provider':{aiProvider:()=>({configured:true,answer:()=>assert.fail('Unexpected model')})}});
  for(const patch of [{event:'not-uuid'},{category:'x'.repeat(101)},{tool:'execute_sql'}])assert.ok((await askAssist({},form({question:'Minhas tarefas?',tool:'get_pending_tasks',consent:'on',...patch}))).error);
  const repeated=form({question:'Minhas tarefas?',tool:'get_pending_tasks',consent:'on'});repeated.append('event',ua);repeated.append('event',ub);assert.ok((await askAssist({},repeated)).error);assert.equal(calls,0);
});

let db,rpc,as,event,client;
before(async()=>{({db,rpc,as,event,client}=await fixture());});after(()=>db?.close());
test('template switch preserves site content, gallery, publication and existing private invitations',async()=>{
  const initial={slug:'qa-template-continuity',title:'Evento QA',story:'História original',description:'Conteúdo real de fixture',privacy:'private',accent:'#536349',background:'#fffdf8',faq:[{question:'Onde?',answer:'No jardim'},{question:'Quando?',answer:'Às 18h'}],sections:['story','gallery','rsvp','faq'],template:'classic'};
  const site=await as(ua,()=>rpc('decpro_save_event_site',[event,initial]));
  const guest=await as(ua,()=>rpc('decpro_save_event_guest',[event,{full_name:'Convidado QA',companions:0}]));
  const token=await as(ua,()=>rpc('decpro_create_guest_invitation',[guest,1,false]));
  await as(ua,()=>rpc('decpro_publish_event_site',[event,'published']));
  const path=a+'/'+site+'/'+key(20)+'.optimized.webp';await db.query("insert into storage.objects(bucket_id,name) values('decpro-event-sites',$1)",[path]);await as(ua,()=>rpc('decpro_attach_site_image',[event,path,false]));
  for(const template of ['minimal','romantic','modern']){
    await as(customer,()=>rpc('decpro_save_event_site',[event,{...initial,template}]));
    const saved=(await db.query('select * from event_sites where id=$1',[site])).rows[0];assert.equal(saved.story,initial.story);assert.deepEqual(saved.faq,initial.faq);assert.deepEqual(saved.gallery_paths,[path]);assert.equal(saved.status,'published');
    await db.exec('set role anon');try{assert.equal(await rpc('decpro_event_site_dto',[initial.slug]),null);const dto=await rpc('decpro_event_site_dto',[initial.slug,token]);assert.equal(dto.template,template);assert.equal(dto.story,initial.story);assert.equal(dto.indexable,false);}finally{await db.exec('reset role');}
  }
  await as(ub,()=>assert.rejects(rpc('decpro_save_event_site',[event,{...initial,template:'modern'}]),/manager|access/i));
});

test('accepted proposal, contract, receipt and financial entry reuse the same source exactly once',async()=>{
  await as(ua,()=>rpc('decpro_ensure_workspace_provider',[a]));
  const lead=await as(ua,()=>rpc('decpro_save_lead',[a,{title:'Atendimento QA integrado',client:{id:client},event_id:event,request_id:key(30)}]));
  const quote=await as(ua,()=>rpc('decpro_create_proposal',[a,lead,key(31)]));
  await as(ua,()=>rpc('decpro_save_and_send_proposal',[a,quote,1,{title:'Proposta QA integrada',expires_on:'2035-12-01',items:[{description:'Serviço',quantity:'3',unit_price:'100.10',discount:'0'}],discount:'0',suggested_deposit:'0',service_details:{}}]));
  await as(customer,()=>rpc('decpro_respond_proposal',[quote,1,'accepted']));
  const payload={title:'Contrato QA integrado',deposit_type:'fixed',deposit_value:'0',payment_model:'single',final_due_date:'2035-11-01'};
  const contract=await as(ua,()=>rpc('decpro_create_managed_contract',[a,payload,key(32),quote]));
  assert.equal(await as(ua,()=>rpc('decpro_create_managed_contract',[a,payload,key(33),quote])),contract);
  await as(ua,()=>signedLifecycle(rpc)('decpro_create_managed_contract',[a,{...payload,activate:true},key(33),quote]));
  await as(ua,async()=>{for(let i=0;i<2;i++)await rpc('decpro_record_contract_payment',[contract,'100.10','2026-01-01','transfer','QA',key(34),true]);});
  const c=(await db.query('select event_id,total,quote_id from client_contracts where id=$1',[contract])).rows[0];assert.equal(c.event_id,event);assert.equal(Number(c.total),300.30);assert.equal(c.quote_id,quote);
  const payments=(await db.query('select id from contract_payments where contract_id=$1',[contract])).rows;assert.equal(payments.length,1);
  assert.equal((await db.query("select count(*)::int n from transactions where source_payment_id=$1 and kind='receita'",[payments[0].id])).rows[0].n,1);
  const schedule=await as(ua,()=>rpc('decpro_contract_installments_page',[contract]));assert.equal(Number(schedule.rows[0].paid),100.10);
  await as(ub,async()=>{await assert.rejects(rpc('decpro_record_contract_payment',[contract,'1','2026-01-01','transfer','',key(35),true]),/access/i);assert.equal((await rpc('decpro_receivables_summary',[b])).received_period,0);});
  const supplierCount=async()=>(await db.query('select count(*)::int n from event_suppliers where event_id=$1',[event])).rows[0].n;
  assert.equal(await supplierCount(),0);
  await db.query("update provider_profiles set city='Assis',state='SP' where organization_id=$1",[a]);
  await as(ua,()=>rpc('decpro_record_contract_payment',[contract,'1.00','2026-01-01','transfer','QA',key(36),true]));
  assert.equal(await supplierCount(),1);
  await db.query('select public.decpro_refresh_contract($1)',[contract]);
  assert.equal(await supplierCount(),1);
});

test('incremental contract fix preserves function identity, ACLs, RLS and every other function',async()=>{
  const legacy=await fixture({through:'202610200003_decpro_client_requests.sql'}),db=legacy.db;
  try {
  const metadata=async()=>(await db.query("select oid,proname,proacl::text,prosecdef,proconfig,provolatile,prosrc from pg_proc where pronamespace='public'::regnamespace order by oid")).rows;
  const policies=async()=>(await db.query('select oid,polrelid,polname,polcmd,polroles,pg_get_expr(polqual,polrelid) as expression from pg_policy order by oid')).rows;
  const before=await metadata(),rls=await policies();
  await db.exec(readFileSync('supabase/migrations/202610200004_decpro_contract_supplier_sync.sql','utf8'));
  const after=await metadata(),changed=after.filter((row,i)=>row.prosrc!==before[i].prosrc);
  assert.deepEqual(changed.map(row=>row.proname),['decpro_refresh_contract']);
  for(let i=0;i<after.length;i++)assert.deepEqual({...after[i],prosrc:null},{...before[i],prosrc:null});
  assert.deepEqual(await policies(),rls);
  await legacy.as(ua,()=>assert.rejects(legacy.rpc('decpro_refresh_contract',[key(99)]),/permission denied/i));
  const definition=(await db.query("select pg_get_functiondef('public.decpro_refresh_contract(uuid)'::regprocedure) as text")).rows[0].text;
  await db.exec(definition.replace('declare c public.client_contracts;','declare /* unknown local customization */ c public.client_contracts;'));
  const customized=await metadata();
  await assert.rejects(db.exec(readFileSync('supabase/migrations/202610200004_decpro_contract_supplier_sync.sql','utf8')),/differs from reviewed baseline/);
  await db.exec('rollback');assert.deepEqual(await metadata(),customized);
  }finally{await db.close();}
});

test('admin data still requires both distinct database barriers and denies non-admin tenants',async()=>{
  await db.query('insert into platform_admins(user_id,is_admin) values($1,true) on conflict(user_id) do update set is_admin=true',[ua]);
  await db.query('insert into auth.sessions(id,user_id) values($1,$1) on conflict do nothing',[ua]);
  await as(ub,()=>assert.rejects(rpc('decpro_admin_trust_page',['reviews']),/administrat|admin/i));
  await rpc('decpro_issue_admin_challenge',[ua,ua,600]);
  await db.query("select set_config('request.jwt.claim.session_id',$1,false)",[ua]);
  try {
    await as(ua,async()=>{assert.ok(await rpc('decpro_admin_trust_page',['reviews']));await assert.rejects(rpc('decpro_admin_trust_page',['verification']),/Sensitive/i);});
    await rpc('decpro_issue_sensitive_challenge',[ua,ua]);
    await as(ua,async()=>{assert.ok(await rpc('decpro_admin_trust_page',['verification']));assert.ok(await rpc('decpro_admin_sensitive_records',['users']));});
  }finally{await db.exec("select set_config('request.jwt.claim.session_id','',false)");}
});
