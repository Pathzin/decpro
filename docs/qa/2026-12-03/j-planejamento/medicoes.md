# j. `decpro_planning_dashboard(null)` (ramo do cliente): EXPLAIN antes e depois

Banco de teste, como `cliente1@qa.test` (`set local role authenticated` e `request.jwt.claim.sub`), dentro de `begin read only`, com `explain (analyze, buffers)` de `select public.decpro_planning_dashboard(null)`. A 1ª execução é aquecimento.

| | execuções (ms) | mediana | blocos (shared hit, após aquecer) |
| --- | --- | --- | --- |
| Antes | 37,3 · 28,0 · 26,8 · 27,0 · 27,3 | 27,0 ms | 387 |
| Depois | 10,3 · 10,6 · 10,7 · 10,7 · 10,7 · 10,7 · 11,2 · 11,8 · 12,3 · 19,6 | 10,7 ms | 138 |

O diagnóstico de 02/12 mediu 147 a 311 ms com o mesmo comando. A queda para 27 ms antes desta trilha veio dos índices da trilha e (PR #5, já aplicados no banco de teste).

Ramo da organização (`fornecedor-ceremonial`, `p_org` da Couto Cerimonial), depois: 3,0 · 3,0 · 3,1 ms, 35 blocos.

## Causa e mudança
No ramo do cliente, o CTE `visible` chamava `decpro_planning_client(id)` para cada evento da plataforma, e cada tarefa chamava `decpro_planning_task_access(id)`. A migration `202612030003_romam_client_planning_dashboard.sql` começa pelos eventos do próprio cliente (`clients.linked_user_id = auth.uid()` ou contrato reconhecido, as mesmas duas regras) e aplica a visibilidade das tarefas e do cronograma em linha: tudo nos eventos pessoais, e só o que não é `internal` nos eventos de uma empresa.

`tests/client-planning-dashboard.test.mjs` roda o mesmo cenário (tarefas internas, compartilhadas e de outro cliente) na função antiga e na nova e exige resultados iguais, para o cliente e para a organização.
