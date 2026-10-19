import {readFileSync} from '../scripts/source-files.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { renderWizardPreview } from '../scripts/event-wizard-preview.mjs';
const nativeRequire=createRequire(import.meta.url);
function load(file){const exports={};const code=ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(code,{exports,Date,require(name){if(name==='@/lib/workspace/validation')return load('src/lib/workspace/validation.ts');if(name.startsWith('@/lib/formatters'))return load('src/lib/formatters.ts');if(name==='@/lib/registration-fields')return load('src/lib/registration-fields.ts');if(name==='./catalog')return load('src/lib/workspace/catalog.ts');return nativeRequire(name);}});return exports;}
const {validateIntake,normalizeCpf}=load('src/lib/events/intake.ts');
const draft=()=>({request_id:'40000000-0000-4000-8000-000000000001',client:{},event:{},services:{},palette:[]});
test('six actual wizard screens render accessible steps and draft action without mandatory client account',()=>{
 for(let step=0;step<6;step++){const html=renderWizardPreview(step);assert.match(html,/aria-current="step"/);assert.match(html,/Salvar rascunho/);assert.ok(!html.includes('name="password"'));assert.ok(!html.includes('service_role'));}
 assert.match(renderWizardPreview(0),/CPF \(opcional e privado\)/);
 assert.match(renderWizardPreview(4),/contrato/i);
 assert.match(renderWizardPreview(5),/Orçamento restante/);
});
test('server validator permits blank drafts but requires minimum final event data',()=>{
 assert.equal(validateIntake(draft(),false).event.name,'');
 assert.throws(()=>validateIntake(draft(),true),/cliente, título, tipo e data/);
});
test('server validator rejects impossible dates, backwards hours and non-finite money',()=>{
 for(const event of [{event_date:'2030-02-30'},{event_time:'20:00',end_time:'19:00'},{expected_budget:'NaN'},{guest_count:'2.5'}])assert.throws(()=>validateIntake({...draft(),event},false));
});
test('optional CPF normalizes without leaking its input in validation errors',()=>{
 assert.equal(normalizeCpf(''),'');assert.equal(normalizeCpf('529.982.247-25'),'52998224725');
 assert.throws(()=>normalizeCpf('11111111111'),error=>!error.message.includes('11111111111'));
});
test('reserved object keys cannot contaminate dynamic category payloads',()=>{
 const input=draft();input.services=JSON.parse('{"__proto__":{"state":"defined"}}');assert.throws(()=>validateIntake(input,false),/Categoria inválida/);
});
