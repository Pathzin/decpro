import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {categoryLoader} from '../scripts/category-preview.mjs';
import {fixture,a,b,ua,ub,customer} from './macrophase-fixture.mjs';
let db,rpc,as,p,q,r;
before(async()=>{
 ({db,rpc,as}=await fixture());
 p=randomUUID();q=randomUUID();r=randomUUID();
 await db.query("insert into provider_profiles(id,organization_id,category_id,professional_name,company_name,city,state,active,public_discovery,public_slug) values($1,$2,'photographer','João Silva','Foto Assis','Assis','SP',true,true,'foto-assis'),($3,$4,'florist','Ana Júlia','Flores Palmital','Palmital','SP',true,true,'flores-palmital'),($5,null,'buffet','Maria D''Ávila','Buffet região','Assis','SP',false,false,'buffet-regiao')",[p,a,q,b,r]);
 await db.query('update provider_profiles set owner_user_id=$1,active=true where id=$2',[ub,r]);
 await db.query("insert into provider_service_areas values($1,'Assis','SP')",[q]);
});
after(()=>db?.close());
const fields=categoryLoader()('src/lib/registration-fields.ts');
test('Brazilian names and cities preserve accents, apostrophes and hyphens and reject numbers',()=>{
 for(const name of ['João da Silva','Ana Júlia',"Maria D'Ávila",'João-Pedro','João D’Ávila'])assert.equal(fields.validPersonName(name),true,name);
 for(const name of ['João123','123','email@gmail.com','<script>','Ana_123'])assert.equal(fields.validPersonName(name),false,name);
 assert.equal(fields.validCity('São José do Rio Preto'),true);assert.equal(fields.validCity('Assis123'),false);
 assert.equal(fields.normalizeText('  Ana   Júlia  '),'Ana Júlia');
});
test('CPF/CNPJ checksums, repeated digits and phone DDD are validated before Auth writes',()=>{
 for(const value of ['529.982.247-25','04.252.011/0001-10'])assert.equal(fields.validDocument(value),true,value);
 for(const value of ['00000000000','52998224724','12345678901','AA252011000110'])assert.equal(fields.validDocument(value),false,value);
 assert.equal(fields.normalizePhone('+55 (11) 99999-9999'),'11999999999');
 assert.equal(fields.normalizePhone('(55) 99999-9999'),'55999999999');
 for(const value of ['00 99999-9999','119999','11999999999oops'])assert.equal(fields.normalizePhone(value),null);
});
test('masks accept pasted digits, preserve logical values and format currency/UF/CEP',()=>{
 assert.equal(fields.formatField('52998224725','document'),'529.982.247-25');
 assert.equal(fields.formatField('04252011000110','document'),'04.252.011/0001-10');
 assert.equal(fields.formatField('11999999999','phone'),'(11) 99999-9999');
 assert.equal(fields.formatField('19800123','cep'),'19800-123');
 assert.equal(fields.formatField('sP12','uf'),'SP');
 assert.equal(fields.formatField('250000','money'),'2.500,00');assert.equal(fields.moneyValue('2.500,00'),2500);
});
test('explicit identity survives pending organization, administrative activation and a fresh identity read',async()=>{
 const user=randomUUID(),email='real-person@gmail.example',name="João-Pedro D'Ávila";
 await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[user,email,{full_name:name}]);
 const org=await as(user,()=>rpc('create_organization',['Empresa real','52998224725','11999999999','Rua das Flores, 125']));
 await as(user,()=>rpc('decpro_save_identity',[name]));
 const check=async()=>{assert.equal((await db.query('select email from auth.users where id=$1',[user])).rows[0].email,email);await as(user,async()=>assert.equal((await db.query('select full_name from profiles where id=$1',[user])).rows[0].full_name,name));};
 await check();assert.equal((await db.query('select status from organizations where id=$1',[org])).rows[0].status,'pending');
 await rpc('decpro_issue_admin_challenge',[ua,ua,600]);await db.query("select set_config('request.jwt.claim.session_id',$1,false)",[ua]);
 await as(ua,()=>rpc('admin_set_organization_status',[org,'active']));await db.exec("select set_config('request.jwt.claim.session_id','',false)");
 await check();await check();assert.equal((await db.query('select status from organizations where id=$1',[org])).rows[0].status,'active');
});
test('identity RPC cannot target another user or use e-mail/numbers as person name',async()=>{
 await as(customer,async()=>{for(const name of ['user@gmail.com','João 123',null])await assert.rejects(rpc('decpro_save_identity',[name]),/Invalid person name/);});
 assert.equal((await db.query("select pronargs from pg_proc where proname='decpro_save_identity'")).rows[0].pronargs,1);
});
test('self requests, forged sender and sending to another own profile fail at the database',async()=>{
 await as(ua,()=>assert.rejects(rpc('decpro_request_partnership',[p,p]),/access denied/));
 await as(ub,()=>assert.rejects(rpc('decpro_request_partnership',[p,q]),/access denied/));
 await as(ub,()=>assert.rejects(rpc('decpro_request_partnership',[q,r]),/access denied/));
});
let request;
test('pending invitation is unique across both directions, private and not public',async()=>{
 request=await as(ua,()=>rpc('decpro_request_partnership',[p,q]));
 await as(ua,()=>assert.rejects(rpc('decpro_request_partnership',[p,q]),/already exists/));
 await as(ub,()=>assert.rejects(rpc('decpro_request_partnership',[q,p]),/already exists/));
 assert.equal((await as(customer,()=>rpc('decpro_partnerships_page',[p]))).total,0);
 assert.equal((await as(customer,()=>db.query('select * from provider_partnerships'))).rows.length,0);
 assert.equal((await rpc('decpro_public_profile',['foto-assis'])).partners.length,0);
 await as(ua,()=>assert.rejects(rpc('decpro_respond_partnership',[request,'accepted']),/response denied/));
 await as(customer,()=>assert.rejects(rpc('decpro_respond_partnership',[request,'accepted']),/response denied/));
});
test('recipient sees request and notification then accepts one symmetric relation',async()=>{
 assert.equal((await as(ub,()=>rpc('decpro_partnerships_page',[q,'received']))).rows[0].other,p);
 assert.ok((await as(ub,()=>rpc('decpro_notifications_page'))).rows.some(n=>n.title==='Nova solicitação de parceria'));
 await as(ub,()=>rpc('decpro_respond_partnership',[request,'accepted']));
 await as(ub,()=>rpc('decpro_respond_partnership',[request,'accepted']));
 assert.equal((await as(customer,()=>rpc('decpro_partnerships_page',[p]))).rows[0].other,q);
 assert.equal((await as(customer,()=>rpc('decpro_partnerships_page',[q]))).rows[0].other,p);
 assert.equal((await db.query("select count(*)::int as n from provider_partnerships where status='accepted'")).rows[0].n,1);
 assert.equal((await rpc('decpro_public_profile',['foto-assis'])).partners[0].id,q);
 assert.equal((await rpc('decpro_public_profile',['flores-palmital'])).partners[0].id,p);
 assert.ok((await as(ua,()=>rpc('decpro_notifications_page'))).rows.some(n=>n.title==='Sua parceria foi aceita'));
});
test('decline notification, cancellation and legacy API preserve consent',async()=>{
 await as(ua,()=>rpc('decpro_respond_partnership',[request,'cancelled']));
 request=await as(ua,()=>rpc('decpro_request_partnership',[p,q]));
 await as(ub,()=>rpc('decpro_respond_partnership',[request,'declined']));
 assert.ok((await as(ua,()=>rpc('decpro_notifications_page'))).rows.some(n=>n.title==='Sua solicitação foi recusada'));
 assert.equal((await as(customer,()=>rpc('decpro_partnerships_page',[p]))).total,0);
 await as(ua,()=>rpc('decpro_set_partner',[p,q,false]));
 assert.equal((await as(customer,()=>rpc('decpro_partnerships_page',[p]))).total,0);
 await as(ua,()=>rpc('decpro_set_partner',[p,q,true]));
});
test('professional discovery uses service regions, excludes own profile and rejects clients/forged provider',async()=>{
 const catalog=await as(ua,()=>rpc('decpro_browse_providers',[p,'','Assis','SP','',1]));
 assert.ok(catalog.rows.some(row=>row.id===q));assert.ok(!catalog.rows.some(row=>row.id===p));assert.ok(catalog.rows.length<=12);
 assert.equal((await as(ua,()=>rpc('decpro_browse_providers',[p,'florist','Palmital','SP','Flores']))).rows[0].id,q);
 await as(customer,()=>assert.rejects(rpc('decpro_browse_providers',[p]),/access denied/));
 await as(ub,()=>assert.rejects(rpc('decpro_browse_providers',[p]),/access denied/));
 await as(ua,async()=>{assert.ok((await db.query('select id,professional_name from provider_profiles where id=$1',[q])).rows.length);await assert.rejects(db.query('select commercial_email from provider_profiles where id=$1',[q]),/permission denied/);});
});
test('public team and commercial contacts require permissions; owner edit DTO remains private',async()=>{
 await as(ub,()=>rpc('decpro_save_provider_presentation',[q,{team_about:'Ana — criação. Maria — produção.',commercial_email:'comercial@example.test',public_email:false,public_address:'Rua das Flores, 125',address_visible:false,website:'https://example.test'}]));
 const dto=await as(customer,()=>rpc('decpro_provider_presentation',[q]));assert.equal(dto.commercial_email,null);assert.equal(dto.public_address,null);assert.match(dto.team_about,/Ana/);
 await as(customer,()=>assert.rejects(rpc('decpro_provider_presentation',[q,true]),/access denied/));
 await as(ua,()=>assert.rejects(rpc('decpro_save_provider_presentation',[q,{}]),/access denied/));
 await as(ub,()=>assert.rejects(rpc('decpro_save_provider_presentation',[q,{website:'javascript:alert(1)'}]),/check constraint/));
 await as(ub,()=>rpc('decpro_save_provider_presentation',[q,{commercial_email:'comercial@example.test',public_email:true,public_address:'Rua das Flores, 125',address_visible:true}]));
 assert.equal((await rpc('decpro_public_profile',['flores-palmital'])).presentation.commercial_email,'comercial@example.test');
});
test('portfolio preserves storage checks and supports caption, order, cover and safe removal',async()=>{
 const paths=[`${p}/${randomUUID()}.optimized.webp`,`${p}/${randomUUID()}.optimized.webp`];
 for(const path of paths){await db.query("insert into storage.objects(bucket_id,name) values('decpro-providers',$1)",[path]);await as(ua,()=>rpc('decpro_save_provider_image',[p,path,'portfolio','Legenda']));}
 let rows=(await db.query('select id,image_path,position from provider_portfolio where provider_id=$1 order by position,id',[p])).rows;
 await as(ub,()=>assert.rejects(rpc('decpro_edit_portfolio',[rows[0].id,'Foreign',0,true]),/access denied/));
 await as(ua,()=>rpc('decpro_edit_portfolio',[rows[1].id,'Nova legenda',-1,true]));
 assert.equal((await db.query('select image_path from provider_portfolio where provider_id=$1 order by position,id',[p])).rows[0].image_path,paths[1]);
 assert.equal((await rpc('decpro_public_profile',['foto-assis'])).portfolio[0].caption,'Nova legenda');
 assert.equal((await db.query('select cover_path from provider_profiles where id=$1',[p])).rows[0].cover_path,paths[1]);
 await as(ua,()=>rpc('decpro_remove_provider_image',[rows[1].id]));assert.equal((await db.query('select cover_path from provider_profiles where id=$1',[p])).rows[0].cover_path,null);
 await as(customer,()=>assert.rejects(db.query("update provider_partnerships set status='accepted'"),/permission denied/));
});
test('new APIs revoke anonymous/internal access and retain RLS/write quotas',async()=>{
 await db.exec('set role anon');try{for(const name of ['decpro_save_identity','decpro_request_partnership','decpro_partnerships_page'])assert.equal((await db.query("select has_function_privilege(current_user,oid,'execute') as allowed from pg_proc where proname=$1",[name])).rows[0].allowed,false);}finally{await db.exec('reset role');}
 await as(customer,()=>assert.rejects(rpc('decpro_partners',[p,q]),/permission denied/));
 await as(customer,()=>assert.rejects(rpc('decpro_provider_rank_trust',[p]),/permission denied/));
 assert.ok((await db.query("select relrowsecurity from pg_class where oid='public.provider_partnerships'::regclass")).rows[0].relrowsecurity);
 assert.equal((await db.query("select count(*)::int as n from pg_trigger where tgrelid='public.provider_partnerships'::regclass and tgname='decpro_security_write_limit'")).rows[0].n,1);
});
test('local performance: bounded catalogue and indexed partnership lookup with EXPLAIN ANALYZE BUFFERS',async()=>{
 await db.exec("insert into provider_profiles(category_id,professional_name,company_name,city,state,active,owner_user_id) select 'photographer','Foto Teste','Studio '||n,'Assis','SP',true,'20000000-0000-4000-8000-000000000002'::uuid from generate_series(1,500) n;analyze provider_profiles;analyze provider_partnerships");
 const body=(await db.query("select prosrc from pg_proc where proname='decpro_rank_real_catalog_providers'")).rows[0].prosrc;
 assert.match(body,/decpro_provider_rank_trust\(p.id\) as trust/);
 assert.match(body,/decpro_provider_trust_internal\(page.id\)/);
 // Same dataset, filters, authorization and engine: compare candidate-proof cost.
 await db.exec(`create function public.decpro_rank_catalog_reference(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean,p_rating numeric,p_verified boolean) returns jsonb language plpgsql volatile security definer set search_path='' as $reference$${body.replace('decpro_provider_rank_trust(p.id) as trust','decpro_provider_trust_internal(p.id) as trust')}$reference$`);
 const referenceQuery=()=>as(ua,()=>rpc('decpro_rank_catalog_reference',['photographer','Assis','SP','',null,null,false,a,null,null,'','recommended',1,false,null,false]));
 const optimizedQuery=()=>as(ua,()=>rpc('decpro_browse_providers',[p,'photographer','Assis','SP','',1]));
 const reference=await referenceQuery(),data=await optimizedQuery(); // Warm both paths.
 const samples=[];for(let i=0;i<3;i++){const t=performance.now();await referenceQuery();const full=performance.now()-t;const next=performance.now();const result=await optimizedQuery();samples.push({referenceMs:full,catalogMs:performance.now()-next});assert.deepEqual(result,reference);}
 const median=key=>samples.map(s=>s[key]).sort((a,b)=>a-b)[1],referenceMs=median('referenceMs'),catalogMs=median('catalogMs');
 assert.deepEqual(data,reference,'Ordering, filters, reasons and complete trust DTO remain identical');
 await db.exec('drop function public.decpro_rank_catalog_reference');
 assert.ok(data.rows.length<=12);assert.ok(data.total>=500);
 const explain=await db.query("explain (analyze,buffers,format json) select id from provider_partnerships where partner_id=$1 and status='pending' order by updated_at desc,id limit 12",[q]);
 const perf={environment:'Local PGlite/PostgreSQL in memory; not remote Supabase or multi-backend concurrency',providers:500,catalogRows:data.rows.length,referenceMs,catalogMs,samples,method:'Median of 3 alternating samples after warming both paths; may share CPU with other local tests',reference:'Full trust for all eligible candidates; same dataset/engine/filter/order and returned DTO',partnershipPlan:explain.rows[0]['QUERY PLAN']};
 mkdirSync('docs/audits/account-provider',{recursive:true});writeFileSync('docs/audits/account-provider/performance.json',JSON.stringify(perf,null,2));
});
