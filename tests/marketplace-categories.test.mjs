import {readFileSync} from '../scripts/source-files.mjs';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';

import {fixture,a,ua,ub,customer} from './macrophase-fixture.mjs';
import {categoryLoader,renderCategoryPreview} from '../scripts/category-preview.mjs';
let db,rpc,as,client,catalog;const providers=[];
const migration=readFileSync('supabase/migrations/202610120006_decpro_marketplace_categories.sql','utf8');
before(async()=>{
 ({db,rpc,as,client}=await fixture());
 catalog=(await db.query('select * from provider_categories order by sort_order,id')).rows;
 for(const category of ['buffet','dj','venue','makeup','furniture_rental','bartender','photographer']) {
  const id=(await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,starting_price,schedule_enabled,public_discovery) values($1,$2,'Premium Eventos','Empresa Real '||$2,'Assis','SP',true,1000,true,true) returning id",[ub,category])).rows[0].id;
  providers.push({id,category});
 }
});after(()=>db?.close());
const discover=(category='',q='',extra=[])=>as(customer,()=>rpc('decpro_discover_catalog_providers',[category,'Assis','SP',q,false,null,null,'',null,false,'recommended',1,false,...extra]));
test('the twenty requested categories reuse eight legacy IDs and preserve Outros',()=>{
 const slugs=['decoradoras','fotografos','filmmakers','floriculturas','chacaras-saloes','locacao-mesas-cadeiras','locacao-carros','cozinheiros','doces-confeitaria','vestidos-ternos','maquiagem','cabeleireiros','buffet','dj','iluminacao','cerimonialista','banda','convites','seguranca','bartender'];
 assert.equal(catalog.length,21);assert.equal(new Set(catalog.map(category=>category.slug)).size,21);
 for(const slug of slugs)assert.ok(catalog.some(category=>category.slug===slug&&category.active),slug);
 assert.equal(catalog.find(category=>category.slug==='chacaras-saloes').id,'venue');assert.equal(catalog.find(category=>category.id==='venue').name,'Lugares');assert.ok(catalog.some(category=>category.id==='other'));
});
test('migration reruns without duplicates or resetting category administration',async()=>{
 await db.exec("update provider_categories set is_featured=true,icon='custom',sort_order=999,active=false where id='car_rental'");
 await db.exec(migration);
 assert.equal((await db.query('select count(*)::integer as n from provider_categories')).rows[0].n,21);
 const row=(await db.query("select * from provider_categories where id='car_rental'")).rows[0];assert.equal(row.icon,'custom');assert.equal(row.active,false);assert.equal(row.sort_order,999);
 await db.exec("update provider_categories set active=true where id='car_rental'");
});
test('duplicate slugs and legacy aliases cannot be taken by another category',async()=>{
 for(const slug of ['buffet','espacos','lugares'])await assert.rejects(db.query("insert into provider_categories(id,name,seo_slug,slug) values('duplicate','Duplicate','duplicate',$1)",[slug]),/already in use|unique/);
});
test('generic search finds categories by name, accent-free term and providers',async()=>{
 for(const [term,category] of [['buffet','buffet'],['dj','dj'],['salão','venue'],['salao','venue'],['maquiagem','makeup'],['cadeiras','furniture_rental']])assert.deepEqual((await discover('',term)).rows.map(row=>row.category_id),[category],term);
 assert.equal((await discover('','premium')).rows.length,providers.length);
});
test('all categories share region, price, date, real review and verification filtering',async()=>{
 assert.equal((await discover('dj')).total,1);
 assert.equal((await discover('dj','',[4,false])).total,0);assert.equal((await discover('dj','',[null,true])).total,0);
 await as(customer,async()=>{
  assert.equal((await rpc('decpro_discover_catalog_providers',['dj','Assis','SP','',false,1500])).total,0);
  assert.equal((await rpc('decpro_discover_catalog_providers',['dj','Palmital','SP','',false,null,null,'',null,false])).total,0);
 });
 const dj=providers.find(provider=>provider.category==='dj');await db.query("insert into provider_service_areas values($1,'Palmital','SP')",[dj.id]);
 assert.equal((await as(customer,()=>rpc('decpro_discover_catalog_providers',['dj','Palmital','SP','',false,null,null,'','2035-11-20',true]))).total,1);
 await as(customer,()=>assert.rejects(rpc('decpro_discover_catalog_providers',['dj','','','',false,null,null,'',null,false,'recommended',1,false,'NaN']),/Invalid/));
});
test('positive rating and verification filters require real eligible review and approved identity',async()=>{
 const id=providers.find(provider=>provider.category==='makeup').id;
 const contract=(await db.query("insert into client_contracts(client_id,provider_id,description,total,deposit_type,deposit_value,deposit_amount,final_due_date) values($1,$2,'Serviço realizado',1000,'fixed',0,0,'2035-11-20') returning id",[customer,id])).rows[0].id;
 await db.query("update client_contracts set service_date='2020-01-01',service_completed_at=now(),status='confirmed' where id=$1",[contract]);
 await as(customer,()=>rpc('decpro_save_provider_review',[contract,5,'Serviço realizado com cuidado',{}]));
 await db.query("insert into provider_verification_requests(provider_id,submitted_by,identity_snapshot,status,profile_checked) values($1,$2,public.decpro_provider_identity_snapshot($1),'verified',true)",[id,ub]);
 const result=await discover('makeup','',[4.5,true]);assert.equal(result.total,1);assert.equal(result.rows[0].trust.rating,5);assert.equal(result.rows[0].trust.review_count,1);assert.equal(result.rows[0].trust.verified,true);
 await db.query("update provider_profiles set phone='11999999998' where id=$1",[id]);assert.equal((await discover('makeup','',[4.5,true])).total,0);
});
test('future database category immediately supports discovery, registration choices and SEO',async()=>{
 await db.exec("insert into provider_categories(id,name,slug,seo_slug,icon) values('photo_booth','Cabine de fotos','cabine-fotos','cabine-fotos','unknown-icon')");
 const category=(await db.query("select * from provider_categories where id='photo_booth'")).rows[0];
 const html=await renderCategoryPreview('explore',[category]);assert.match(html,/Cabine de fotos/);assert.match(html,/cliente\/cabine-fotos/);assert.match(html,/<svg/);
 const registration=await renderCategoryPreview('provider',[category]);assert.match(registration,/value="photo_booth"/);
 assert.equal((await rpc('decpro_public_local_page',['cabine-fotos','assis-sp'])).indexable,false);
 await db.exec("delete from provider_categories where id='photo_booth'");
});
test('inactive categories leave discovery and SEO while stored provider relations survive',async()=>{
 const before=(await discover('dj')).total;assert.equal(before,1);await db.exec("update provider_categories set active=false where id='dj'");
 assert.equal((await discover('dj')).total,0);assert.equal(await rpc('decpro_public_local_page',['dj','assis-sp']),null);
 assert.equal((await db.query("select count(*)::integer n from provider_profiles where category_id='dj'")).rows[0].n,1);
 await db.exec("update provider_categories set active=true where id='dj'");
});
test('organization providers can select an active category and foreign identities cannot edit them',async()=>{
 const data={category_id:'bartender',professional_name:'Profissional Real',company_name:'Empresa Real',city:'Assis',state:'SP',active:true,areas:[],event_types:[]};
 const id=await as(ua,()=>rpc('decpro_save_provider',[data,a]));assert.equal((await db.query('select category_id from provider_profiles where id=$1',[id])).rows[0].category_id,'bartender');
 await as(ub,()=>assert.rejects(rpc('decpro_save_provider',[data,a,id]),/Foreign provider/));
 await db.exec("update provider_categories set active=false where id='makeup'");await as(ua,()=>assert.rejects(rpc('decpro_save_provider',[{...data,category_id:'makeup'},a,id]),/Active category required/));await db.exec("update provider_categories set active=true where id='makeup'");
});
test('favorites and comparison use the same real provider data for new categories',async()=>{
 const id=providers.find(provider=>provider.category==='dj').id;
 await db.query('insert into client_favorites(client_id,provider_id) values($1,$2)',[customer,id]);
 assert.equal((await as(customer,()=>rpc('decpro_discover_catalog_providers',['','','','',false,null,null,'',null,false,'recommended',1,true]))).rows[0].id,id);
 const comparison=await as(customer,()=>rpc('decpro_compare_providers',[[id],null,false,'Assis']));assert.equal(comparison.rows[0].category_name,'DJ');assert.equal(comparison.rows[0].starting_price,1000);assert.equal(comparison.rows[0].trust.review_count,0);
});
test('guided event accepts all active services and recommendations stay within missing categories',async()=>{
 const services=Object.fromEntries(catalog.filter(category=>category.active).map(category=>[category.id,{state:['dj','photographer','bartender'].includes(category.id)?'missing': 'not_needed'}]));
 const id=await as(ua,()=>rpc('decpro_save_event_intake',[a,null,{client:{id:client},event:{name:'Catalog Event',principal_name:'Cliente',event_type:'Casamento',event_date:'2035-12-20',city:'Assis',state:'SP'},services},true]));
 const rows=(await db.query('select category_id,service_state from event_tasks where event_id=$1 and category_id is not null',[id])).rows;
 assert.equal(rows.length,catalog.length);
 assert.deepEqual(rows.filter(row=>row.service_state==='missing').map(row=>row.category_id).sort(),['bartender','dj','photographer']);
 for(const category of ['bartender','dj','photographer'])assert.ok((await as(ua,()=>rpc('decpro_event_trusted_recommendations',[a,category,'Assis','SP',2000,1,'','2035-12-20']))).rows.every(row=>row.category_id===category));
});
test('SEO and sitemap retain the three-provider threshold and canonical/legacy venue routes',async()=>{
 let page=await rpc('decpro_public_local_page',['dj','assis-sp']);assert.equal(page.indexable,false);
 for(let i=0;i<2;i++)await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'dj',$2,$2,'Assis','SP',true,true)",[ub,'DJ Real '+i]);
 page=await rpc('decpro_public_local_page',['dj','assis-sp']);assert.equal(page.indexable,true);assert.ok((await rpc('decpro_public_index_page')).rows.includes('/dj/assis-sp'));
 assert.equal((await rpc('decpro_public_local_page',['espacos','assis-sp'])).category_slug,'chacaras-saloes');
 assert.equal((await rpc('decpro_public_local_page',['chacaras-saloes','assis-sp'])).total,1);
});
test('catalog loader reads beyond one PostgREST page and propagates errors',async()=>{
 const {loadCategories}=categoryLoader()('src/lib/marketplace/categories.ts');const ranges=[];
 const supabase={from(){const query={select:()=>query,order:()=>query,eq:()=>query,range:async(from,to)=>{ranges.push([from,to]);return {data:Array.from({length:from===0?200:1},()=>catalog[0])};}};return query;}};
 assert.equal((await loadCategories(supabase)).length,201);assert.deepEqual(ranges,[[0,199],[200,399]]);
 const bad={from(){const query={select:()=>query,order:()=>query,eq:()=>query,range:async()=>({error:{message:'private'}})};return query;}};await assert.rejects(loadCategories(bad),/categorias/);
});
test('actual exploration, featured cards, provider form, empty state and wizard render database categories',async()=>{
 for(const kind of ['explore','provider','wizard']) {const html=await renderCategoryPreview(kind,catalog);for(const category of catalog)assert.ok(html.includes(category.display_name||category.name),kind+': '+category.id);}
 const featured=await renderCategoryPreview('featured',catalog);assert.match(featured,/Ver todas as categorias/);assert.ok(!featured.includes('cliente/locacao-carros'));
 const empty=await renderCategoryPreview('empty',catalog);assert.match(empty,/Ainda não encontramos profissionais dessa categoria na sua região/);assert.match(empty,/name="rating"/);assert.match(empty,/name="verified"/);
 const wizard=await renderCategoryPreview('wizard',catalog);assert.match(wizard,/Não preciso deste serviço/);
});
test('critical frontend paths have no static category allowlist and aliases resolve dynamically',()=>{
 const load=categoryLoader(),{resolveCategory,matchesCategory}=load('src/lib/marketplace/category-types.ts');
 assert.equal(resolveCategory(catalog,'lugares').slug,'chacaras-saloes');assert.equal(matchesCategory(catalog.find(category=>category.id==='venue'),'salão'),true);
 for(const file of ['src/lib/marketplace/data.ts','src/components/marketplace/portal-shell.tsx','src/app/cliente/[categoria]/page.tsx','src/components/marketplace/provider-editor.tsx'])assert.ok(!/decoradoras|fotografos|floriculturas|category_id\|\|"decorator"|const categories=/.test(readFileSync(file,'utf8')),file);
});
test('new discovery is client-only and internal ranking/category management retain authorization',async()=>{
 await as(ua,()=>assert.rejects(rpc('decpro_discover_catalog_providers'),/Client identity/));
 await as(customer,()=>assert.rejects(rpc('decpro_admin_category_settings',['unauthorized',{name:'Unapproved',slug:'unapproved'}]),/challenge|verification|Administrative/i));
 await as(customer,()=>assert.rejects(rpc('decpro_rank_catalog_providers',['','','','',null,null,false,null,null,null,'','recommended',1,false,null,false]),/permission denied/));
});
