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
 assert.match(html,/href="\/especialidades"[^>]*>Explorar fornecedores/);
 assert.doesNotMatch(html,/category_(grid|card)|Todas as categorias|Profissionais na sua região|Buscar profissionais/);
 for(const label of ['Olá, Daniel','Casamento','Seus próximos passos','Próximos vencimentos','Conversas recentes','Orçamento','Comprometido','Pago'])assert.ok(html.includes(label),label);
 assert.ok(html.includes('30.000'));assert.ok(html.includes('16.000'));assert.ok(html.includes('6.000'));
 assert.ok(!calls.some(call=>['category_catalog','discover'].includes(call.name)));
});

test('client portal no longer has Explore; discovery is the public specialties catalog',async()=>{
 const {readFileSync}=await import('node:fs');
 const nav=readFileSync('src/lib/marketplace/portal-navigation.ts','utf8'),shell=readFileSync('src/components/marketplace/portal-shell.tsx','utf8'),proxy=readFileSync('src/proxy.ts','utf8');
 assert.doesNotMatch(nav,/"\/cliente\/explorar"/);assert.doesNotMatch(shell,/\/cliente\/explorar/);
 assert.match(proxy,/\/cliente\\\/explorar/);assert.match(proxy,/especialidades/);
 assert.match(readFileSync('src/app/cliente/[categoria]/page.tsx','utf8'),/redirect\(`\/especialidades\//);
});

test('every client portal route renders with the shared shell and generic navigation',async()=>{
 for(const kind of portalPreviewKinds){const html=await renderClientPortal(kind,catalog);assert.match(html,/class="portal_shell"/);assert.match(html,/aria-label="Portal da cliente"/);assert.doesNotMatch(html,/<a\b[^>]*>\s*<a\b|<button\b[^>]*>\s*<button\b/);}
});
