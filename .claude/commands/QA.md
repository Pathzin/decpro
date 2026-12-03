---
description: Orquestra os agentes de QA do Romam. Uso - /QA MODO=teste ou /QA MODO=completo
argument-hint: MODO=teste | MODO=completo
---

Você coordena os agentes de QA em `.claude/agents/qa-*.md`. Argumentos: $ARGUMENTS (padrão `MODO=teste`).

Regras: leia `docs/qa/README.md` antes. O banco é o projeto de TESTE de `.env.local`. Nunca imprima nem comite segredos. Os agentes de diagnóstico não alteram código. Não crie agendamento, launchd nem cron.

Defina `DATA` como a data de hoje (AAAA-MM-DD) e `SAIDA=docs/qa/$DATA`.

## Preparação (os dois modos)
1. Confira que a porta 3001 está livre: `lsof -iTCP:3001 -sTCP:LISTEN`. Se estiver ocupada por outro processo, pare e avise.
2. Suba o servidor em background: `npm run dev -- --port 3001 --hostname 127.0.0.1`. Aguarde `curl -s http://127.0.0.1:3001/` responder 200.
3. Rode `node scripts/qa/seed.mjs` e confirme `21/21`.
4. Obtenha o slug público de um fornecedor com SELECT: `select public_slug from public.provider_profiles p join public.organization_members m on m.organization_id=p.organization_id join auth.users u on u.id=m.user_id where u.email='fornecedor-ceremonial@qa.test'`.

## MODO=teste
Execute em paralelo, cada agente com sua própria sessão de navegador:
- `qa-visual`: persona `cliente1@qa.test`; rotas `/`, `/buscar`, `/p/<slug>`; viewports 390 e 1440; saída `$SAIDA/visual`.
- `qa-cliente-vitrine`: persona `cliente1@qa.test`; viewports 390 e 1440; saída `$SAIDA/vitrine`.

Depois, grave `docs/qa/teste-$DATA.md` com: preparação (seed, servidor), achados de cada agente no formato comum, prints, permissões pedidas e o que não foi verificado.

## MODO=completo (limite de 3 horas)
Execute todos os agentes: `qa-visual`, `qa-fluxos`, `qa-fornecedor`, `qa-cliente-vitrine`, `qa-seguranca`, `qa-desempenho` e `qa-poda`.
- Personas: anônimo, `cliente1..3`, os 21 `fornecedor-<categoria>`, `equipe-cerimonial` e `admin` (o admin exige a resposta do desafio, ainda não automatizada).
- Rotas: todas as `page.tsx` de `src/app`. Viewports: 320, 390, 768 e 1440.
- Rode no máximo 3 agentes ao mesmo tempo. Ao atingir 3 horas, pare e registre o que ficou pendente.
- Consolide em `docs/qa/relatorio-$DATA.md`, ordenado por severidade, com: achados, candidatos a remoção, medições de desempenho, a matriz `docs/qa/matriz-paineis.md` e migrations novas marcadas como "pendentes para produção".

## Encerramento (os dois modos)
1. Derrube o servidor iniciado na preparação e confirme a porta 3001 livre.
2. Rode `node scripts/qa/reset.mjs` e confirme `restantes: 0`.
3. Restaure `docs/audits/account-provider/performance.json` se mudou.
4. Não corrija nada nesta etapa. Correções e commits só depois do relatório, em branch `qa/*`.
