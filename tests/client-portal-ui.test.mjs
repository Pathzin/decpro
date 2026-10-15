import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './macrophase-fixture.mjs';
import {renderClientPortal,portalPreviewKinds} from '../scripts/client-portal-preview.mjs';
let db,catalog;
before(async()=>{({db}=await fixture());catalog=(await db.query('select * from provider_categories where active order by sort_order,id')).rows;});
after(()=>db?.close());

test('Home shows personal event data and one Explore CTA without marketplace reads',async()=>{
 const calls=[];const html=await renderClientPortal('home',catalog,{calls});
 assert.equal((html.match(/Explorar fornecedores/g)||[]).length,1);
 assert.match(html,/href="\/cliente\/explorar"[^>]*>Explorar fornecedores/);
 assert.doesNotMatch(html,/category_(grid|card)|Todas as categorias|Profissionais na sua região|Buscar profissionais/);
 for(const label of ['Seu próximo capítulo, Daniel','Casamento','Seus próximos passos','Próximos vencimentos','Conversas recentes','Orçamento','Contratado','Pago'])assert.ok(html.includes(label),label);
 assert.ok(html.includes('30.000'));assert.ok(html.includes('16.000'));assert.ok(html.includes('6.000'));
 assert.ok(!calls.some(call=>['category_catalog','discover'].includes(call.name)));
});

test('Explore renders the complete database catalog with real category links and one catalog read',async()=>{
 const calls=[];const html=await renderClientPortal('explore',catalog,{calls});
 assert.equal(catalog.length,21);assert.equal((html.match(/class="category_card(?: [^"]+)?"/g)||[]).length,21);
 for(const category of catalog){assert.ok(html.includes('aria-label="Explorar '+(category.display_name||category.name)+'"'),category.name);assert.ok(html.includes('/cliente/'+category.slug+'?city=C%C3%A2ndido+Mota&amp;state=SP'),category.slug);}
 assert.equal(calls.filter(call=>call.name==='category_catalog').length,1);
 assert.match(html,/Todas as categorias/);assert.match(html,/21 categorias/);assert.match(html,/Profissionais na sua região/);
});

test('new categories appear automatically; inactive categories do not',async()=>{
 const added={...catalog[0],id:'new',slug:'servico-novo',name:'Serviço novo',display_name:null,icon:'not-an-icon',description:'Descrição administrada no catálogo.',active:true};
 const html=await renderClientPortal('explore',[...catalog,{...added,id:'hidden',slug:'inativa',active:false},added]);
 assert.match(html,/Explorar Serviço novo/);assert.match(html,/Descrição administrada no catálogo/);assert.doesNotMatch(html,/Explorar Inativa|\/cliente\/inativa/);
 assert.equal((html.match(/class="category_card(?: [^"]+)?"/g)||[]).length,22);assert.doesNotMatch(html,/undefined/);
});

test('search supports category aliases and preserves region in GET controls and links',async()=>{
 const html=await renderClientPortal('explore',catalog,{search:{q:'SALÃO',city:'Assis',state:'SP'}});
 assert.equal((html.match(/class="category_card(?: [^"]+)?"/g)||[]).length,1);
 assert.match(html,/\/cliente\/chacaras-saloes\?city=Assis&amp;state=SP/);
 assert.match(html,/name="q"[^>]*value="SALÃO"/);assert.match(html,/name="city"[^>]*value="Assis"/);assert.match(html,/name="state"[^>]*value="SP"/);
 assert.match(html,/action="\/cliente\/explorar"/);
});

test('Explore handles empty category searches and provider regions with explanatory states',async()=>{
 const html=await renderClientPortal('empty',catalog,{search:{q:'categoria-inexistente'}});
 assert.match(html,/Nenhuma categoria corresponde à busca/);assert.match(html,/Ainda não encontramos profissionais nessa região/);assert.match(html,/Explore outras categorias ou altere sua localização/);
});

test('every client portal route renders with the shared shell and generic navigation',async()=>{
 for(const kind of portalPreviewKinds){const html=await renderClientPortal(kind,catalog);assert.match(html,/class="portal_shell"/);assert.match(html,/aria-label="Portal da cliente"/);assert.doesNotMatch(html,/<a\b[^>]*>\s*<a\b|<button\b[^>]*>\s*<button\b/);}
});
