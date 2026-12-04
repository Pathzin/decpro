# Trilha e: desempenho, banco e remoções aprovadas (medições)

Branch `qa/desempenho-poda`, base `qa/setup` (`dc9921d`), 03/12/2026. Os números brutos estão em [medicoes-depois.json](medicoes-depois.json). A linha de base do diagnóstico está em [../completo/desempenho/medicoes-antes.json](../completo/desempenho/medicoes-antes.json).

Prints: esta trilha não altera telas. O código removido não tem rota (sem tela), e a mudança no cabeçalho da home mantém o mesmo HTML inicial. Por isso não há prints antes e depois.

## 1. Banco: índices

Migration nova: `supabase/migrations/202612030001_romam_qa_performance_indexes.sql`. As migrations do repositório rodam em `begin; ... commit;` e nenhuma usa `CONCURRENTLY`, então a nova segue o mesmo padrão (`create index if not exists`, sem `CONCURRENTLY`). Todas as colunas foram conferidas em `information_schema.columns` do banco de teste antes de escrever a migration. Nenhuma foi descartada.

- Aplicada **somente no banco de teste** (`psql -f`, saída 0). Os 9 índices aparecem em `pg_indexes`. Depois do `analyze`, `provider_categories` passou a ter `n_live_tup = 21` e `events` `n_live_tup = 5`, os dois com `last_analyze` preenchido.
- `supabase_migrations.schema_migrations` do teste não registra as migrations recentes (só há uma versão), então nenhum registro foi inserido.
- **Pendente para produção.** A aplicação exige autorização do dono.
- Nenhuma função de acesso, política RLS ou RPC `SECURITY DEFINER` foi alterada.

### Método

`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` dentro de `begin read only ... rollback`, com 1 aquecimento e 3 medições. Nenhuma RPC que grava foi chamada. A consulta `latest` de `decpro_message_inbox_state` foi reproduzida como SELECT, com `auth.uid()` vindo de `request.jwt.claims` e o papel do dono, que equivale à execução `SECURITY DEFINER` (sem RLS). Ela inclui `decpro_notice_access(r.id)` e não inclui o filtro de preferências, que é uma variável do plpgsql. A coluna "seqscan off" repete a consulta com `enable_seqscan = off` para mostrar se existe índice utilizável. Com tabelas de 7 a 52 linhas, o planejador prefere Seq Scan mesmo quando o índice existe.

### Antes e depois

| Consulta | Antes: ms (3 medições) | Antes: blocos | Antes: plano / índice | Depois: ms | Depois: blocos | Depois: plano / índice |
| --- | --- | --- | --- | --- | --- | --- |
| `latest` do inbox, cliente1 | 8,55 / 9,08 / 8,49 | 167 | Index Scan `notice_source_lookup` + **Sort** | 8,51 / 8,46 / 8,59 | 174 | **Index Only Scan `planning_reminders_inbox_latest`**, sem Sort |
| `latest` do inbox, fornecedor-ceremonial | 5,54 / 5,71 / 5,69 | 135 | Index Scan `notice_source_lookup` + **Sort** | 10,01 / 5,67 / 5,76 | 140 | **Index Only Scan `planning_reminders_inbox_latest`**, sem Sort |
| Tarefas abertas do evento do cliente1 (`event_id` + status, ordem por prazo) | 0,048 / 0,046 / 0,079 | 2 | Index Scan `event_tasks_organization_id_event_id_due_date_idx` (índice começa por `organization_id`) | 0,052 / 0,078 / 0,057 | 2 | Index Scan **`event_tasks_event_status_due`** |
| `conversations.peer_provider_id = X` | 0,033 / 0,031 / 0,033 | 1 | Seq Scan; seqscan off: `professional_conversation_pair` (expressão) | 0,032 / 0,032 / 0,033 | 1 | Seq Scan; seqscan off: **`conversations_peer_provider`** |
| `commercial_leads.provider_id = X` | 0,031 / 0,041 / 0,031 | 1 | Seq Scan; seqscan off: nenhum índice | 0,031 / 0,033 / 0,032 | 1 | Seq Scan; seqscan off: **`commercial_leads_provider`** |
| `commercial_leads.conversation_id = X` | 0,033 / 0,032 / 0,037 | 1 | Seq Scan; seqscan off: nenhum índice | 0,032 / 0,031 / 0,033 | 1 | Seq Scan; seqscan off: **`commercial_leads_conversation`** |
| `messages.sender_provider_id = X` | 0,037 / 0,032 / 0,033 | 1 | Seq Scan; seqscan off: nenhum índice | 0,044 / 0,054 / 0,034 | 1 | Seq Scan; seqscan off: **`messages_sender_provider`** |
| `quotes.provider_id = X` | 0,043 / 0,044 / 0,039 | 11 | Seq Scan; seqscan off: nenhum índice | 0,034 / 0,033 / 0,035 | **2** | Bitmap Index Scan **`quotes_provider`** |
| `planning_reminders` por `(organization_id, event_id)` | 0,028 / 0,030 / 0,032 | 2 | Index Scan `planning_reminders_organization_id_identity_key_key` (só a org) | 0,024 / 0,024 / 0,027 | 2 | Index Scan **`planning_reminders_org_event`** |
| `planning_reminders` por `(organization_id, task_id)` | 0,045 / 0,046 / 0,054 | 4 | Index Scan `..._identity_key_key` (só a org) | 0,043 / 0,044 / 0,058 | 4 | Index Scan **`planning_reminders_org_task`** |

Leitura:

- Com o seed atual, o tempo não muda: as tabelas cabem em 1 a 11 blocos. O ganho é de plano. Agora todas as buscas por FK têm índice utilizável, em vez de varrer a tabela inteira quando ela crescer. A consulta `latest` deixou de ordenar em memória e passou a ler direto do índice parcial, na ordem do `limit 50`.
- O custo da `latest` (5 a 9 ms) vem de `decpro_notice_access(r.id)`, chamada por linha, e não da varredura. Corrigir isso exige reescrever as funções de acesso, o que está fora do escopo desta trilha. Os achados de `decpro_planning_dashboard(null)` (150 a 310 ms) e de `mine`/`notifications` no inbox continuam abertos pelo mesmo motivo.
- O índice antigo `support_notice_events` ainda existe. Remova-o em outra migration depois de confirmar `idx_scan = 0` em `pg_stat_user_indexes` de produção.

## 2. Bundle da home

`src/components/home/header.tsx` deixou de importar `browserClient` no topo do arquivo. O cliente do Supabase agora é carregado com `import("@/lib/supabase/browser")` dentro do `useEffect`, e o comportamento continua o mesmo: depois da hidratação, a sessão local define o nome no cabeçalho, e erros são ignorados.

Método: o mesmo do diagnóstico. `DECPRO_AUDIT_DIST=development npx next analyze --output --snapshot qa-e-antes|qa-e-depois` e `next analyze export --route /`, somando os parts em `static/*.js` (KiB). Os chunks de grupos `async` (import dinâmico) aparecem separados.

| `/` | JS inicial bruto | JS inicial gzip | Chunks iniciais | Supabase no JS inicial | Chunk carregado depois (async) |
| --- | --- | --- | --- | --- | --- |
| Antes (`qa-e-antes`) | 880,4 KiB | 314,2 KiB | 11 | 233.900 B (68.974 B gzip) | nenhum |
| Depois (`qa-e-depois`) | **629,3 KiB** | **239,5 KiB** | 10 | **0** | 251,3 KiB (74,8 KiB gzip), com 233.912 B do Supabase |

O JS inicial da home cai 251 KiB brutos (cerca de 75 KiB gzip). O cliente do Supabase continua sendo baixado depois da montagem, para ler a sessão, mas sai do caminho crítico da hidratação. Para tirá-lo da home de vez, a sessão teria de ser decidida no servidor, o que tornaria a página dinâmica. Isso fica para decisão do dono.

## 3. Remoções

Cada remoção foi precedida de `grep` em `src`, `tests`, `scripts`, `package.json` e `.github`. Depois das remoções, o mesmo `grep` pelos caminhos apagados não retorna nada. Nenhum registro financeiro, contrato, proposta ou dado de usuário foi tocado. Nenhum dos itens tem rota, então não há tela para registrar (sem tela).

### Grupo A: `src/components/dashboard.tsx`

- Evidência: `grep -rnE "components/dashboard['\"]|from ['\"]\./dashboard['\"]|StatCard" src tests scripts` só encontra a própria definição (`src/components/dashboard.tsx:2`).
- As classes `stat-value` continuam em `src/styles/primitives.css` porque são seletores compartilhados. Elas não foram tocadas.

### Grupo B: `src/components/landing/footer.module.css`

- Evidência: `grep -rnF "footer.module" src tests scripts` não retorna nada. `landing/footer.tsx` usa `home/home.module.css`.

### Grupo C: 4 scripts sem referência

`scripts/inspect-macrophase-schema.mjs`, `scripts/audit-discovery-support-hotfix.mjs`, `scripts/audit-registration-reference.mjs` e `scripts/audit-landing-ui.mjs`.

- Evidência: `grep -rnF "<nome>" package.json .github src tests scripts AGENTS.md docs` (sem `docs/audits`) só encontra os relatórios de QA de 02/12 que os listam como candidatos. Nenhum script importa outro deste grupo.

### Grupo D: landing antiga (18 arquivos e 1 teste)

Removidos: `src/components/landing/{continuation.tsx, continuation.module.css, depth.tsx, depth.module.css, editorial.tsx, editorial.module.css, featured-providers.tsx, featured-providers.module.css, header.tsx, hero-slideshow.tsx, hero-slideshow.module.css, menu.tsx, sections.tsx, showcase.tsx, showcase.module.css, showcase-quality.ts}`, `src/components/ui/tilt.tsx`, `src/components/ui/tilt-scope.tsx` e `tests/landing-showcase-quality.test.mjs`.

- Evidência: os arquivos só se importam entre si (`sections` → `hero-slideshow`, `continuation`; `continuation` → `editorial`; `header` → `menu`; `showcase` → `sections`, `tilt-scope`; `featured-providers` → `tilt`, `showcase-quality`). Fora do grupo, só testes os carregavam. Os módulos que eles importam (`botanical-background`, `category-visuals`, `location-category`, `sample-providers`, `app/landing.module.css`, `ui/provider-photo`, `lib/marketplace/demo`, `client-resources`, `catalog`) continuam com importadores vivos e não ficaram órfãos.
- Ajustes nos testes:
  - `tests/landing-continuation.test.mjs`: saíram os testes "all resource destinations exist..." (lista `clientResources`, que só existia em `continuation.tsx`), "four editorial steps..." (`editorial.tsx`) e "resource professional preview..." (`ResourceProvider`, só em `continuation.tsx`). Os testes de `landing-destination`, `resource-search.tsx`, da composição da home e do login continuam.
  - `tests/landing-reference.test.mjs`: saíram "landing composition keeps semantic working destinations..." (`landing/sections.tsx`) e "category presentation respects the live active catalog..." (`FeaturedCategories` da landing antiga). Em "web photographs...", a verificação dos WebP continua, e a de `src="https://"` agora lê a home atual (`src/app/page.tsx` e `home/{header,sections,interactive,how-it-works}.tsx`). **A asserção "exatamente 1 `preload`" foi removida**: ela só valia para a landing antiga, e a home atual tem 2 (`interactive.tsx:28` e `how-it-works.tsx:114`). Em "featured public search retains the canonical publication boundary...", o teste agora chama a RPC `decpro_public_search` como `anon`, no lugar do wrapper apagado, e mantém as mesmas asserções de fronteira de publicação e DTO.
  - `tests/provider-preview.test.mjs`: saíram os 3 testes de `featured-providers.tsx` ("landing preview reuses public search...", "empty or unavailable landing...", "featured cards render one to eight..."). O componente só existia na landing antiga.
  - `tests/landing-resources-footer.test.mjs`: as âncoras `categorias` e `como-funciona` do rodapé agora são conferidas em `home/sections.tsx` e `home/how-it-works.tsx`, onde existem hoje.
  - `tests/home-how-it-works.test.mjs` e `tests/remove-assist.test.mjs`: os caminhos apagados saíram das listas.
  - `tests/landing-showcase-quality.test.mjs` foi apagado inteiro: `isShowcaseReady` só existia em `landing/showcase-quality.ts`.

### Não removido: `marketplace/category-discovery.*` e `scripts/category-preview.mjs`

O diagnóstico de poda estava incompleto. `scripts/category-preview.mjs` exporta `categoryLoader`, o carregador de módulos usado por cerca de 30 testes e 8 scripts. Além disso, `renderCategoryPreview`, que carrega `category-discovery.tsx`, é usado por `tests/marketplace-categories.test.mjs` e `scripts/audit-category-ui.mjs`. Remover esses arquivos quebraria a suíte. Se o dono quiser seguir, é preciso apagar só `CategoryDiscovery` e `renderCategoryPreview` e ajustar esses dois consumidores, em outra tarefa.

## Verificação

`DECPRO_AUDIT_DIST=development npm run check` passou na 2ª tentativa: 728 testes, 0 falhas e build concluído. A 1ª tentativa também passou, mas deixou 2 avisos novos de import sem uso nos testes ajustados. Eles foram corrigidos. Os avisos restantes já existiam antes (3 de `quality/no-direct-console` e 18 de lint de promises). `docs/audits/account-provider/performance.json` e `tsconfig.json` foram restaurados depois do check.
