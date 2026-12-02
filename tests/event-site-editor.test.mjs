import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {fixture,customer} from './macrophase-fixture.mjs';import {categoryLoader} from '../scripts/category-preview.mjs';
const {slugify,slugProblem}=categoryLoader()('src/lib/event-sites/slug.ts');
let db,rpc,as,event;
before(async()=>{({db,rpc,as,event}=await fixture());});after(()=>db?.close());
const save=(data,ev=event)=>as(customer,()=>rpc('decpro_save_event_site',[ev,{title:'Festa',privacy:'private',sections:['rsvp'],...data}]));
test('typed addresses become valid slugs; short and reserved ones are explained',()=>{
 assert.equal(slugify('Aniversário da Júlia!'),'aniversario-da-julia');
 assert.equal(slugify('  Casamento   Ana & Pedro  2026 '),'casamento-ana-pedro-2026');
 assert.equal(slugify('ÇÃO---ção'),'cao-cao');
 assert.equal(slugify('😀🎉'),'');
 assert.equal(slugify('a'.repeat(79)+' bb').length<=80,true);
 assert.doesNotMatch(slugify('a'.repeat(79)+' bb'),/-$/);
 assert.match(slugProblem(slugify('Jo')),/pelo menos 3/);
 assert.match(slugProblem('admin'),/reservado/);
 assert.equal(slugProblem('festa-da-julia'),null);
});
test('the database refuses duplicate, reserved and malformed addresses',async()=>{
 await save({slug:'festa-unica'});
 const other=await as(customer,()=>rpc('decpro_client_save_event',[null,{event_date:'2036-01-01'}]));
 await as(customer,()=>assert.rejects(rpc('decpro_save_event_site',[other,{slug:'festa-unica',title:'Outro',sections:['rsvp']}]),e=>e.code==='23505'));
 for(const slug of ['admin','Festa','festa--dupla','-festa','fe','a'.repeat(81)])await assert.rejects(save({slug}),new RegExp('check|violates'),slug);
});
test('the host keeps editing after publishing and the page stays published',async()=>{
 await save({slug:'festa-publicada'});
 await as(customer,()=>rpc('decpro_publish_event_site',[event,'published']));
 await save({slug:'festa-publicada',title:'Festa renovada',subtitle:'Novo texto',template:'romantic',accent:'#aa3366'});
 const row=(await db.query('select status,title,template,accent from event_sites where event_id=$1',[event])).rows[0];
 assert.deepEqual({...row},{status:'published',title:'Festa renovada',template:'romantic',accent:'#aa3366'});
 await save({slug:'festa-renomeada'});
 assert.equal((await db.query('select slug from event_sites where event_id=$1',[event])).rows[0].slug,'festa-renomeada');
});
test('texts are accepted up to each limit and refused beyond it',async()=>{
 await save({slug:'festa-textos',title:'T'.repeat(200),subtitle:'s'.repeat(500),description:'d'.repeat(2000),story:'h'.repeat(6000),dress_code:'r'.repeat(1000)});
 for(const data of [{title:'T'.repeat(201)},{title:'   '},{subtitle:'s'.repeat(501)},{description:'d'.repeat(2001)},{story:'h'.repeat(6001)},{dress_code:'r'.repeat(1001)},{accent:'red'}])await assert.rejects(save({slug:'festa-textos',...data}),/check|violates|Invalid/,Object.keys(data)[0]);
 await assert.rejects(save({slug:'festa-textos',faq:[{question:'',answer:'Resposta sem pergunta'}]}),/Invalid FAQ/);
 await assert.rejects(save({slug:'festa-textos',story:'ç'.repeat(6000),description:'ç'.repeat(2000),dress_code:'ç'.repeat(1000),faq:Array.from({length:20},()=>({question:'ç'.repeat(200),answer:'ç'.repeat(100)}))}),/Invalid event site|FAQ|check/);
 await save({slug:'festa-textos',title:'<script>alert(1)</script> & "aspas"'});
 assert.equal((await db.query('select title from event_sites where event_id=$1',[event])).rows[0].title,'<script>alert(1)</script> & "aspas"');
});
