# Desempenho: medições de linha de base e achados (QA completo, 02/12/2026)

Branch `qa/setup`, commit `eb6d3eb`. Servidor `next dev` 16.4.6 em `http://127.0.0.1:3001`, já em execução. Banco: projeto Supabase de teste (PostgreSQL 17.11) com os dados do seed de QA. Nenhum código ou dado foi alterado. Os números brutos estão em [medicoes-antes.json](medicoes-antes.json).

## Limitações

- As páginas foram medidas no `next dev`, não em produção. Use os números para comparar antes e depois no mesmo ambiente, não como tempo real de produção.
- `scripts/audit-global-performance.mjs` não foi executado. Ele sobe outro Next nas portas 3112 ou 3113 e, no modo produção, exige um build em `.next`, a mesma pasta usada pelo servidor de desenvolvimento. Além disso, o caminho padrão do Chrome é de Windows (`C:\Program Files\...`). `docs/audits/account-provider/performance.json` não foi tocado.
- Os bundles vêm de `DECPRO_AUDIT_DIST=development npx next analyze --output --snapshot qa-perf-before-2026-12-02`, gravado em `.next-audit-dev/diagnostics/analyze` (pasta ignorada pelo git). Os bytes são atribuídos pelo analisador, não medidos na rede.
- As RPCs públicas (`decpro_public_profile`, `decpro_public_discovery`, `decpro_public_search` e `decpro_public_category_page`) gravam em `decpro_private.public_access_attempts` (limite de tentativas), portanto não são somente leitura. Elas não passaram por `EXPLAIN ANALYZE`. A tentativa foi feita dentro de `begin read only`, o Postgres recusou o INSERT e nada foi gravado. No lugar delas, medi as consultas internas de leitura e os números do `pg_stat_statements`.
- O seed tem poucas linhas (25 fornecedores, 9 conversas, 41 tarefas, 44 lembretes). Por isso, Seq Scan em si não é problema hoje. Os achados de banco tratam de custo **por linha**, que cresce com o total de linhas da plataforma, não com os dados de cada usuário.
- `/buscar?categoria=dj` foi medida como foi pedido, mas a página lê o parâmetro `category`. `categoria` é ignorado, então essa URL equivale a `/buscar`.

## Medições (antes)

### Páginas públicas (curl, 1 aquecimento + 3 medições)

| Rota | Status | TTFB (s) | Total (s) | Mediana total (s) | Bytes HTML |
| --- | --- | --- | --- | --- | --- |
| `/` | 200 | 0,025 / 0,020 / 0,022 | 0,296 / 0,220 / 0,209 | 0,220 | 217.889 |
| `/buscar` | 200 | 0,023 / 0,022 / 0,037 | 0,230 / 0,238 / 0,289 | 0,238 | 55.016 |
| `/buscar?categoria=dj` | 200 | 0,029 / 0,038 / 0,033 | 0,250 / 0,223 / 0,261 | 0,250 | 55.042 |
| `/p/profissional-57413d318a354815badd` | 200 | 0,062 / 0,055 / 0,018 | 0,169 / 0,133 / 0,113 | 0,133 | 44.408 |

Sem sessão, `/cliente` e `/profissional` respondem 307 para `/entrar` em cerca de 3 ms.

### Painéis autenticados (agent-browser, `performance.getEntriesByType('navigation')`, 1 aquecimento + 3 medições)

| Rota | Persona | TTFB (ms) | DOMContentLoaded (ms) | Mediana DCL (ms) | HTML (bytes) | Requisições | Requisições ao Supabase pelo navegador |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/cliente` | cliente1 | 32 / 26 / 30 | 641 / 578 / 576 | 578 | ~21.100 | 41 a 43 | 5 |
| `/profissional` | fornecedor-ceremonial | 37 / 24 / 29 | 429 / 307 / 343 | 343 | ~14.820 | 39 | 4 |
| `/dashboard` | fornecedor-ceremonial | 68 / 32 / 25 | 471 / 366 / 365 | 366 | ~15.500 | 38 | 4 |

Ida e volta HTTP até o Supabase a partir desta máquina: mediana de **32 ms** (`/auth/v1/health`, 6 amostras).

### Banco: `pg_stat_statements` (acumulado desde 08/11/2026, agrupado por RPC ou tabela)

| Consulta | Chamadas | Total (s) | Média (ms) | Máx. (ms) | Blocos/chamada |
| --- | --- | --- | --- | --- | --- |
| Realtime `list_changes` (WAL, `wal->>...`) | 83.930 | 604,1 | 7,20 | 757 | 2.585 |
| `decpro_planning_dashboard` | 9.534 | 426,7 | 44,75 | 2.815 | 407 |
| `decpro_commercial_metrics` | 9.488 | 75,1 | 7,91 | 1.341 | 16 |
| `decpro_receivables_summary` | 9.497 | 48,0 | 5,05 | 854 | 15 |
| `decpro_message_inbox_state` | 1.580 | 45,9 | 29,02 | 2.065 | 2.071 |
| `decpro_category_context` | 10.479 | 33,7 | 3,22 | 648 | 17 |
| `decpro_public_profile` | 290 | 29,9 | 103,22 | 2.699 | 1.406 |
| `decpro_public_search` | 273 | 15,5 | 56,63 | 453 | 3.014 |
| `decpro_provider_trust` | 962 | 12,1 | 12,55 | 418 | 167 |
| `decpro_public_category_page` | 855 | 9,2 | 10,76 | 1.263 | 320 |
| `decpro_public_discovery` | 128 | 4,3 | 33,65 | 399 | 1.201 |
| `decpro_client_summary` | 74 | 3,0 | 40,99 | 1.807 | 698 |
| `decpro_account_access` / `decpro_accounts` / `profiles` / `organization_members` / `organizations` | cerca de 11 mil cada | 7 a 19 cada | 0,7 a 1,8 | — | 4 a 16 |

`pg_stat_statements.track = top`: as consultas dentro das funções não aparecem separadas.

### Banco: `EXPLAIN (ANALYZE, BUFFERS)` (somente leitura, `begin read only`, 1 aquecimento + 3 medições)

| Caso | Papel | Execução (ms) | Blocos em cache |
| --- | --- | --- | --- |
| `decpro_planning_dashboard(org)` | fornecedor-ceremonial | 2,7 / 2,2 / 2,2 | 25 |
| `decpro_planning_dashboard(null)` (cliente) | cliente1 | **147 / 256 / 311** | 1.903 |
| `decpro_commercial_metrics(org)` | fornecedor-ceremonial | 3,5 / 3,6 / 8,6 | 17 |
| `decpro_message_inbox_state()` | fornecedor-ceremonial | **126 / 70 / 56** | 840 |
| `decpro_message_inbox_state()` | cliente1 | 55 / 33 / 32 | 651 |
| `decpro_client_summary()` | cliente1 | 9,4 / 8,4 / 9,0 | 139 |
| `conversations where decpro_conversation_member(id)` | fornecedor | 12,2 / 12,6 / 12,3 (9 linhas, Seq Scan, filtro avaliado 2 vezes) | 303 |
| `event_tasks where decpro_planning_task_access(id)` | fornecedor | 32,0 / 32,0 / 32,0 (41 linhas, Seq Scan) | 484 |
| `planning_reminders where decpro_notice_access(id)` | fornecedor | 15,7 / 63,6 / 15,5 (44 linhas, Seq Scan) | 416 |
| Parceiros do perfil público (`decpro_partners` por fornecedor) | postgres | 19,7 / 22,7 / 19,7 | 681 |
| `provider_profiles where decpro_visible_provider(id)` | postgres | 22,4 / 28,0 / 19,5 (25 linhas) | 628 |
| Filtro de `decpro_public_discovery`, sem filtros | postgres | 24,5 / 19,5 / 19,5 | 629 |
| Filtro de `decpro_public_discovery`, categoria `dj` | postgres | 1,3 / 1,4 / 1,6 | 30 |
| Filtro de `decpro_public_discovery`, texto `festa` + cidade | postgres | 24,5 / 21,5 / 32,7 | 630 |

### JS por rota (next analyze, build de produção Turbopack, 123 rotas de página)

| Rota | JS cliente bruto (KB) | gzip estimado (KB) | Chunks |
| --- | --- | --- | --- |
| `/daniel/olimbo@@/decpro22/providers/[id]` | 946,5 | 341,4 | 14 |
| `/profissional/perfil` | 945,7 | 341,6 | 15 |
| `/perfil-publico` | 944,9 | 341,2 | 14 |
| `/eventos/novo` | 907,3 | 325,7 | 13 |
| `/cliente` | 906,5 | 325,5 | 13 |
| `/cliente/planejamento` e `/cliente/planejamento/[id]` | 900,6 | 322,9 | 13 |
| `/comercial/propostas/[id]` | 899,1 | 322,8 | 13 |
| `/` | 880,4 | 314,2 | 11 |
| `/profissional` | 879,5 | 314,4 | 13 |
| `/buscar` e `/p/[slug]` | 597,3 | 227,6 | 9 |
| Menor rota (`/_global-error`) | 556,3 | 206,4 | 7 |

Base comum: `next` e o React compilado somam cerca de 600 KB brutos em todas as rotas. O cliente do Supabase (`auth-js`, `realtime-js`, `phoenix`, `storage-js`, `postgrest-js`, `supabase-js`, `ssr` e `iceberg-js`) entra em 106 das 123 rotas, com cerca de 228 KB brutos (67 KB gzip) por rota.

## Achados, por impacto

### Painel do cliente: `decpro_planning_dashboard(null)` custa 150 a 310 ms e cresce com todos os eventos da plataforma
- Severidade: alta
- Perfil: cliente
- Rota: `/cliente` (e `/cliente/planejamento`, via `PlanningDashboardPanel` em `src/components/planning/panels.tsx:30`)
- Viewport: n/a
- Evidência: EXPLAIN 147 / 256 / 311 ms e 1.903 blocos com 5 eventos e 41 tarefas. O mesmo RPC com `p_org` leva 2,2 ms. No `pg_stat_statements`, o RPC é o 2º em tempo total: 426,7 s em 9.534 chamadas, média de 44,75 ms e máximo de 2.815 ms.
- Causa provável: no ramo do cliente, o CTE `visible` faz `select ... from public.events where ... public.decpro_planning_client(id)`, uma chamada de função por evento de **toda** a plataforma. Depois, cada tarefa chama `decpro_planning_task_access(id)`, que repete `decpro_planning_staff` e `decpro_planning_client`, e `decpro_planning_summary(e.id)` repete tudo isso. É um N+1 dentro do SQL: o custo é O(eventos + tarefas da plataforma), não O(eventos do cliente).
- Correção sugerida: no ramo `p_org is null`, comece pelos eventos do cliente com junção direta: `clients.linked_user_id = auth.uid()` união `client_contracts.client_id = auth.uid()` com os mesmos status de `decpro_planning_client`; o índice `clients (linked_user_id, organization_id) where linked_user_id is not null` já existe. Depois aplique o filtro de visibilidade das tarefas em linha (`visibility <> 'internal'`), sem chamar a função por linha. Índice de apoio (migration nova):
  ```sql
  create index if not exists event_tasks_event_status_due on public.event_tasks (event_id, status, due_date, id);
  ```
  Meça de novo com o mesmo EXPLAIN como `cliente1` (meta: menos de 10 ms, como no ramo da organização).

### `decpro_message_inbox_state` roda em todo painel, a cada 15 s e a cada mudança em qualquer conversa ou mensagem
- Severidade: alta
- Perfil: cliente, fornecedor e admin
- Rota: todos os layouts com `MessageInboxLive` (`src/app/cliente/layout.tsx`, `src/app/(workspace)/profissional/layout.tsx` e o painel admin)
- Viewport: n/a
- Evidência: EXPLAIN 56 a 126 ms (fornecedor, 840 blocos) e 32 a 55 ms (cliente, 651 blocos). No `pg_stat_statements`: 1.580 chamadas, média de 29 ms, máximo de 2.065 ms e 2.071 blocos por chamada. Subconsultas internas: `conversations where decpro_conversation_member(id)` leva 12 ms para 9 linhas, com o filtro avaliado duas vezes (função + RLS), e `planning_reminders where decpro_notice_access(id)` leva 15 a 63 ms para 44 linhas. As duas fazem Seq Scan de toda a tabela.
- Causa provável: (1) Os CTEs `mine` e `support` e a contagem `notifications` filtram as tabelas inteiras com funções de acesso por linha (definição atual no banco, obtida com `pg_get_functiondef`). (2) Em `src/components/marketplace/message-inbox-live.tsx:47-49`, o canal assina `postgres_changes` em `messages` e `conversations` **sem filtro**, então qualquer mensagem da plataforma dispara `refresh()` em todos os navegadores conectados. Além disso, há `setInterval(onVisible, 15000)` na linha 51.
- Correção sugerida: reescreva `mine` como `select id, updated_at from conversations where client_id = auth.uid() union all ... where provider_id in (provedores gerenciados)`, usando os índices `(client_id, updated_at desc, id)` e `(provider_id, updated_at desc, id)`, que já existem. Faça o mesmo para `notifications`, partindo de `recipient_user_id = auth.uid()` e das organizações ativas. No cliente, filtre o canal de `conversations` por `client_id=eq.<userId>` ou `provider_id=eq.<id>` e remova a assinatura global de `messages`. A mudança em `conversations.updated_at` já sinaliza mensagem nova, mas confirme isso antes de remover.

### Realtime é o maior consumidor do banco (`list_changes`: 604 s, 83.930 chamadas)
- Severidade: média
- Perfil: todos os autenticados
- Rota: layouts com `MessageInboxLive`
- Viewport: n/a
- Evidência: `pg_stat_statements` registra a consulta de WAL do Realtime em 1º lugar, com 604,1 s no total, média de 7,2 ms, máximo de 757 ms e 2.585 blocos por chamada.
- Causa provável: há assinaturas `postgres_changes` sem filtro em `messages` e `conversations` (`message-inbox-live.tsx:47-49`), e o Realtime avalia RLS para cada assinante a cada mudança. As políticas chamam `decpro_conversation_member`, a mesma função cara do achado anterior.
- Correção sugerida: a mesma do achado anterior, com filtros por coluna nas assinaturas. Alternativa: um canal de broadcast por usuário, alimentado pelo gatilho que já cria `planning_reminders` com `source_kind = 'message'`. A assinatura de `planning_reminders` já filtra por `recipient_user_id`. Compare `calls` e `total_exec_time` de `list_changes` antes e depois, com `pg_stat_statements_reset()` feito pelo dono.

### Perfil público e busca: `decpro_visible_provider` e `decpro_partners` calculados por fornecedor de toda a base
- Severidade: média
- Perfil: visitante
- Rota: `/p/[slug]`, `/buscar` e páginas locais
- Viewport: n/a
- Evidência: `decpro_public_profile` tem média de 103 ms, máximo de 2.699 ms e 1.406 blocos por chamada. `decpro_public_search` tem média de 56,6 ms e 3.014 blocos. A consulta de parceiros leva 19,7 a 22,7 ms e `visible_provider` sobre os 25 fornecedores leva 19,5 a 28 ms, cerca de 0,8 ms por fornecedor. Com a categoria `dj`, que filtra pelo índice antes, o filtro da busca cai para 1,3 ms.
- Causa provável: em `decpro_private.profile_without_public_services`, o bloco `partners` faz `select ... from provider_profiles p where p.public_discovery and decpro_visible_provider(p.id) and decpro_partners(pid, p.id)`, o que percorre todos os fornecedores a cada visualização de perfil. `decpro_visible_provider` chama `decpro_provider_publication_missing(id)`, que calcula a completude da publicação em tempo de leitura. `decpro_public_discovery` faz o mesmo no CTE `filtered`. Com 1.000 fornecedores, a extrapolação linear dá cerca de 800 ms por perfil.
- Correção sugerida: (1) Em `partners`, parta de `provider_partnerships` do `pid` (pares aceitos) e aplique `decpro_visible_provider` somente aos parceiros encontrados. (2) Mantenha uma coluna `publication_ready boolean` em `provider_profiles`, atualizada por gatilho nas tabelas que `decpro_provider_publication_missing` consulta. Assim, a busca filtra por coluna indexada. Índice de apoio (migration nova, após a coluna existir):
  ```sql
  create index if not exists provider_profiles_public_ready on public.provider_profiles (category_id, company_name, id) where public_discovery and active and publication_ready;
  ```

### Cliente do Supabase (cerca de 67 KB gzip) carregado na home só para ler a sessão
- Severidade: média
- Perfil: visitante
- Rota: `/` (e 105 outras rotas)
- Viewport: todas
- Evidência: o analisador atribui 233.900 bytes brutos e 68.974 bytes gzip de `@supabase/*`, `iceberg-js` e `cookie` ao JS cliente de `/`. A home soma 880,4 KB brutos, contra 597,3 KB de `/buscar`, que não carrega o Supabase. O HTML da home tem 217.889 bytes, 4 vezes o de `/buscar`.
- Causa provável: `src/components/home/header.tsx:6` importa `browserClient` para chamar `auth.getSession()` no `useEffect` da linha 26 e decidir o texto do cabeçalho.
- Correção sugerida: decida o estado logado no servidor (`getIdentity({tolerateSessionFailure: true})` no layout ou na página) e passe-o como prop ao cabeçalho. Outra opção é `import("@/lib/supabase/browser")` dinâmico dentro do efeito. Meça de novo com `next analyze export` no mesmo snapshot de rotas. Investigue também o HTML de 218 KB da home, provavelmente com dados inline do catálogo ou da vitrine.

### Cadeia sequencial de identidade antes dos dados do painel
- Severidade: média
- Perfil: fornecedor e equipe
- Rota: `/dashboard` e demais rotas de `(workspace)`
- Viewport: n/a
- Evidência: `pg_stat_statements` mostra cerca de 11 mil chamadas de cada etapa: `decpro_account_access`, `decpro_accounts`, `organization_members`, `profiles` e `organizations`. Cada ida e volta ao Supabase leva cerca de 32 ms nesta máquina. DCL medido: 366 ms em `/dashboard`.
- Causa provável: `src/lib/auth.ts:9-46` faz `auth.getUser()`, depois `rpc('decpro_account_access')`, depois `accountType()`, depois `Promise.all([organization_members, profiles])` e depois `organizations`. São 5 idas e voltas sequenciais (cerca de 160 ms) antes do `Promise.all` da página. Em seguida, `decpro_category_context` roda cerca de 10 mil vezes, uma por carregamento.
- Correção sugerida: uma RPC `decpro_workspace_identity()` (STABLE, SECURITY DEFINER, mesmas verificações) que devolva o tipo de conta, a organização, o status e o nome em uma chamada. Ou, no mínimo, buscar `organizations` em junção com `organization_members` (`select organization_id, organizations(id,name,status)`). Preserve as verificações de acesso e os redirecionamentos atuais.

### Índice parcial de `planning_reminders` não cobre a lista `latest` do inbox
- Severidade: baixa
- Perfil: todos os autenticados
- Rota: layouts com `MessageInboxLive`
- Viewport: n/a
- Evidência: o índice existente é `(recipient_user_id, created_at desc, id desc) where source_kind = any(array['message','proposal_received','proposal_accepted'])`. A consulta `latest` de `decpro_message_inbox_state` filtra `source_kind in ('message','proposal_received','proposal_accepted','event_site_support','contract_signature')`. O predicado não implica o do índice, então o planejador não pode usá-lo.
- Correção sugerida (migration nova):
  ```sql
  create index if not exists planning_reminders_inbox_latest on public.planning_reminders (recipient_user_id, created_at desc, id desc)
    where source_kind in ('message','proposal_received','proposal_accepted','event_site_support','contract_signature');
  ```
  Depois de confirmar com EXPLAIN que o índice novo é usado e o antigo não tem mais uso (`pg_stat_user_indexes.idx_scan`), remova o antigo em outra migration.

### Chaves estrangeiras sem índice
- Severidade: baixa
- Perfil: n/a
- Rota: n/a (exclusões em cascata e junções reversas)
- Viewport: n/a
- Evidência: a comparação entre `pg_constraint` e `pg_index` encontrou mais de 55 FKs sem índice com a FK como prefixo, todas em tabelas pequenas hoje. As que aparecem em caminhos de leitura são `conversations.peer_provider_id` (o índice existente usa `LEAST/GREATEST` e não serve a busca por `peer_provider_id`), `commercial_leads.provider_id` e `.conversation_id`, `messages.sender_provider_id`, `quotes.provider_id`, `supplier_requests.provider_id`, `client_contracts.event_id` e `.quote_version_id`, e `planning_reminders (organization_id, event_id)` e `(organization_id, task_id)`. A lista completa sai com a consulta `fk_no_index` registrada no JSON.
- Correção sugerida (migration nova; somente as que servem leitura ou cascata de tabelas que crescem):
  ```sql
  create index if not exists conversations_peer_provider on public.conversations (peer_provider_id) where peer_provider_id is not null;
  create index if not exists commercial_leads_provider on public.commercial_leads (provider_id) where provider_id is not null;
  create index if not exists commercial_leads_conversation on public.commercial_leads (conversation_id) where conversation_id is not null;
  create index if not exists messages_sender_provider on public.messages (sender_provider_id) where sender_provider_id is not null;
  create index if not exists quotes_provider on public.quotes (provider_id) where provider_id is not null;
  create index if not exists planning_reminders_org_event on public.planning_reminders (organization_id, event_id) where event_id is not null;
  create index if not exists planning_reminders_org_task on public.planning_reminders (organization_id, task_id) where task_id is not null;
  ```

### Estatísticas ausentes em tabelas de catálogo
- Severidade: baixa
- Perfil: n/a
- Rota: `/buscar` e `/`
- Viewport: n/a
- Evidência: `provider_categories` tem 21 linhas, mas `n_live_tup = 0`, e `last_analyze` e `last_autoanalyze` são nulos. `events` também nunca passou por ANALYZE (`n_mod_since_analyze = 36`).
- Correção sugerida: o dono roda `analyze public.provider_categories, public.events;` no banco de teste. Não há mudança de código. Sem estatísticas, o planejador estima 0 linhas e pode escolher planos ruins quando a tabela crescer.

## N+1 no código da aplicação

Procurei `await` dentro de laços e `map(async ...)` em `src/`. Não há N+1 de rede nos carregamentos de página. `src/components/workspace/collection.tsx:28` usa `Promise.all(rows.map(async ...))` só para renderizar; as reservas vêm em lote (`decpro_inventory_reserved` com `p_item_ids`). Os N+1 relevantes estão no SQL: funções de acesso chamadas por linha, descritas nos achados acima.
