import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planningPreviewKinds,renderPlanningPreview} from '../scripts/planning-preview.mjs';
for(const kind of planningPreviewKinds)test(`planning UI: actual ${kind} component renders with safe fixtures`,async()=>{const html=await renderPlanningPreview(kind);assert.ok(html.length>500);assert.ok(!html.includes('undefined'));assert.ok(!html.includes('href="/admin'));});
test('provider UI omits private guest counts and controls',async()=>{const html=await renderPlanningPreview('provider');assert.ok(!html.includes('>Convidados<'));assert.ok(!html.includes('Adicionar convidado'));assert.ok(!html.includes('Mesa 01'));});
test('client UI has status collaboration without staff task creation or private template editors',async()=>{const html=await renderPlanningPreview('client');assert.ok(html.includes('Atualizar status'));assert.ok(!html.includes('Adicionar tarefa'));assert.ok(!html.includes('Templates'));});
test('private guest form uses bounded optional contact information and dietary free text',async()=>{const html=await renderPlanningPreview('guests');assert.ok(html.includes('name="dietary"'));assert.ok(html.includes('name="companions"'));assert.ok(html.includes('Sem mesa'));assert.ok(html.includes('Dados privados'));});
test('empty checklist and guest views remain usable',async()=>{for(const kind of ['checklist','guests','tables']){const html=await renderPlanningPreview(kind,true);assert.ok(html.includes('Nenhum registro'));}});
