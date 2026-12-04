# Poda: candidatos a remoção (QA completo, 2026-12-02)

Agente: qa-poda. Somente leitura: nenhum código, dado ou migration foi alterado. Banco consultado: projeto de TESTE, somente SELECT.

## Método e limitações

- Graphify: o binário está instalado, mas não existe `graphify-out/`. Gerar o grafo gravaria fora de `docs/qa/`, o que a regra do agente proíbe. Substituí o grafo por dois scripts no scratchpad (não versionados):
  - resolução de imports (`from`, `import()`, `@import`, `require`, alias `@/`) em `src`, `tests` e `scripts`, com alcançabilidade transitiva a partir das entradas do App Router (`page`, `layout`, `route`, `sitemap`, `robots`, `manifest`, `loading`, `error`, `not-found`), `src/proxy.ts` e `src/instrumentation.ts`;
  - a mesma análise só com entradas de produção, para separar "usado só por teste".
- Cada candidato foi confirmado com `grep -rnF "<caminho ou símbolo>" src tests scripts supabase docs` (resultados abaixo).
- Tabelas: `pg_stat_user_tables` (n_live_tup, n_tup_ins/upd/del) no banco de teste. Esses contadores mostram escritas desde o último reset de estatísticas, não datas; o banco não tem coluna de "última escrita" comum. O banco de teste só contém o que o seed de QA e as auditorias criaram, então zero linhas não prova falta de uso.
- Funções SQL: definição mais recente de cada função nas migrations, com fechamento transitivo a partir das RPCs citadas em `src`. Políticas RLS e chamadas dinâmicas não entram na análise, por isso a lista de funções sem chamada é só indicativa; cito apenas as que conferi.
- Rotas: 121 `page.tsx`. Procurei literais e prefixos de cada caminho em `src` (links, `redirect`, `sitemap.ts`, `robots.ts`, `proxy.ts`, menus em `src/lib/portal-navigation.ts`, `src/lib/marketplace/portal-navigation.ts`, `src/components/workspace/context-navigation.tsx`, `src/lib/workspace/catalog.ts`). A rota administrativa aparece aqui como `<admin>`.
- Fora do escopo por regra: registros financeiros, contratos, propostas e dados de usuários. As tabelas `contract_installments`, `contract_signatures`, `quote_versions`, `commercial_activities` e `closed_accounts` aparecem nos contadores, mas não são candidatas.

## Resumo

| # | Candidato | Classificação |
| --- | --- | --- |
| 1 | Landing antiga (`src/components/landing/*`, 15 arquivos) e `ui/tilt*` | Remoção segura (com ajuste de testes) |
| 2 | `src/components/dashboard.tsx` | Remoção segura |
| 3 | `src/components/landing/footer.module.css` | Remoção segura |
| 4 | `src/components/marketplace/category-discovery.*` | Remoção segura (com o script de preview) |
| 5 | `src/lib/notifications/delivery.ts` | Precisa decisão do dono |
| 6 | Botão flutuante "Instalar Romam" em `src/components/growth/pwa.tsx` | Precisa decisão do dono |
| 7 | Dois cards de fornecedor (`PublicProviderCard` e `SupplierCard`) | Precisa decisão do dono |
| 8 | Capacidade `logistics` | Precisa decisão do dono |
| 9 | Scripts sem referência em `scripts/` (6) | Remoção segura (4) / precisa decisão (2) |
| 10 | Rota `/cadastro/decoradora` (só redireciona) | Precisa decisão do dono |
| 11 | Funções SQL sem chamada em `src` (recomendações e jobs) | Precisa decisão do dono |
| 12 | Restos de Assist/IA | Nada a remover no app; só o comentário em `home/sections.tsx:231` |
| 13 | Tabelas sem uso | Nenhuma tabela sem caminho de uso encontrada |

## Achados

### 1. Landing antiga fora da árvore de produção
- Severidade: baixa
- Perfil: todos (visitante)
- Rota: `/` (substituída por `src/components/home/*`)
- Viewport: n/a
- Evidência: nenhum arquivo alcançável a partir de `src/app`, `src/proxy.ts` ou `src/instrumentation.ts` importa estes arquivos: `src/components/landing/{continuation.tsx,continuation.module.css,depth.tsx,depth.module.css,editorial.tsx,editorial.module.css,featured-providers.tsx,featured-providers.module.css,header.tsx,hero-slideshow.tsx,hero-slideshow.module.css,menu.tsx,sections.tsx,showcase.tsx,showcase.module.css,showcase-quality.ts}`, `src/components/ui/tilt.tsx` e `src/components/ui/tilt-scope.tsx`. Juntos somam cerca de 680 linhas de TSX/TS, sem contar o CSS. `tilt*` só é importado por `landing/showcase.tsx:5` e `landing/featured-providers.tsx:7`. Depois de `grep -rnF "landing/<arquivo>" src tests scripts`, restam só leituras de teste:
  - `tests/landing-continuation.test.mjs:23,34,94` (continuation, editorial)
  - `tests/provider-preview.test.mjs:26,29,39,46` e `tests/landing-reference.test.mjs:91,107,113,142` (featured-providers, sections, hero-slideshow, header)
  - `tests/landing-resources-footer.test.mjs:48`, `tests/home-how-it-works.test.mjs:37`, `tests/landing-showcase-quality.test.mjs:5`
  - `tests/remove-assist.test.mjs:21` (só confere que `continuation.tsx` não contém Assist)
  
  `depth.tsx`, `menu.tsx`, `showcase.tsx` e `sections.tsx` ainda linkam para `/cadastro/decoradora`, rota que só redireciona (achado 10).
- Causa provável: o commit `0e5edb1` (home refresh) trocou a landing por `src/components/home/*` e não apagou a anterior. Os arquivos `catalog*.ts`, `category-visuals.ts`, `client-resources.tsx`, `footer.tsx`, `search*.tsx`, `location-category.tsx`, `city-input.tsx`, `resource-search.tsx`, `botanical-background.*` e `sample-providers.ts` continuam em uso e ficam fora deste candidato.
- Correção sugerida: remover os 18 arquivos listados e os testes (ou trechos) que só os carregam. Em `tests/remove-assist.test.mjs:21` e `tests/home-how-it-works.test.mjs:37`, basta retirar os caminhos apagados da lista. Rodar `npm run check`. Risco baixo: os arquivos não entram no bundle, e o risco se limita a testes quebrados se algum ficar de fora.

### 2. `src/components/dashboard.tsx` sem importador
- Severidade: baixa
- Perfil: n/a
- Rota: n/a
- Viewport: n/a
- Evidência: `grep -rln "components/dashboard\|from \"./dashboard\"" src tests scripts` não retorna nada. A única menção é o hash em `docs/audits/decpro2-04/baseline.json:1430`. O arquivo exporta `StatCard` e dados fixos de exemplo (17 linhas).
- Causa provável: o painel antigo foi substituído por `src/app/(workspace)/dashboard/page.tsx`.
- Correção sugerida: apagar o arquivo. Na correção, conferir se as classes globais `stat-card`, `stat-heading` e `stat-value` ficam sem uso. Risco nulo em runtime.

### 3. `src/components/landing/footer.module.css` órfão
- Severidade: baixa
- Perfil: n/a
- Rota: `/`
- Viewport: n/a
- Evidência: `src/components/landing/footer.tsx:4` importa `@/components/home/home.module.css`, não `footer.module.css`. `grep -rnF "footer.module" src tests scripts` não retorna nada (só docs históricos em `docs/LANDING-*.md`).
- Causa provável: o footer passou a usar o módulo da home.
- Correção sugerida: apagar o CSS. Risco nulo.

### 4. `CategoryDiscovery` usado só por script de preview
- Severidade: baixa
- Perfil: cliente
- Rota: nenhuma
- Viewport: n/a
- Evidência: `grep -rn "category-discovery" src tests scripts` retorna só o próprio componente (`src/components/marketplace/category-discovery.tsx:6`) e `scripts/category-preview.mjs:24,43`, além de remapeamentos de nome de classe em `scripts/audit-client-catalog.mjs:25` e `scripts/client-portal-preview.mjs:55`. Nenhuma página o importa.
- Causa provável: a descoberta por categoria migrou para `/especialidades` e `/cliente/[categoria]`.
- Correção sugerida: remover `category-discovery.tsx`, `category-discovery.module.css` e `scripts/category-preview.mjs`. As duas linhas de remapeamento nos outros scripts podem ficar, porque são inofensivas. Risco baixo: só some uma prévia de auditoria antiga.

### 5. Adaptador de notificações WhatsApp/push inativo
- Severidade: baixa
- Perfil: n/a
- Rota: n/a
- Viewport: n/a
- Evidência: nenhum arquivo de `src` importa `src/lib/notifications/delivery.ts` (8 linhas). Só `tests/macrophase-ui.test.mjs:10` o carrega, e `docs/PHASE-4-5.md:131` o descreve como interface preparada, com `send()` devolvendo `sent:false`.
- Causa provável: o adaptador foi preparado para o futuro e nunca conectado.
- Correção sugerida: o dono decide se WhatsApp/push continua no roadmap. Se sair, apagar o arquivo, ajustar o teste e a seção do `PHASE-4-5.md`. Risco: perder o ponto de extensão documentado.

### 6. Atalho "Instalar Romam" no fim das telas de painel
- Severidade: baixa
- Perfil: todos
- Rota: todas, exceto `/`
- Viewport: 320 a 1440 px
- Evidência: `src/app/layout.tsx:24` renderiza `<PWAInstall/>` depois de `{children}` em todas as páginas. `src/components/growth/pwa.tsx:6` mostra um `<aside>` com o botão "Instalar Romam" sempre que o navegador dispara `beforeinstallprompt`, fora da home. A home já tem a seção própria (`src/components/home/app-download.tsx` e `install-actions.tsx`).
- Causa provável: o prompt global é anterior à seção de instalação da home.
- Correção sugerida: o dono decide se o atalho fica só na home. Se sim, remover apenas o `<aside>`, o estado `event/message` e os listeners de `beforeinstallprompt`/`appinstalled` em `pwa.tsx`. O registro e a limpeza do service worker (`navigator.serviceWorker.register('/sw.js'...)`) precisam continuar. Risco: apagar o componente inteiro desliga o service worker, o modo offline e o push preparado.

### 7. Dois cards de fornecedor público
- Severidade: baixa
- Perfil: visitante/cliente
- Rota: `/buscar`, `/[category]/[region]` e a busca da landing (`PublicProviderCard`); `/especialidades/[group]` (`SupplierCard`)
- Viewport: todas
- Evidência: `src/components/growth/public-provider.tsx:4` (`PublicProviderCard`, estilo `growth.module.css .card`) é usado em `src/app/buscar/page.tsx:39`, `src/app/[category]/[region]/page.tsx:29` e `src/components/landing/search-results.tsx:18`. `src/components/home/sections.tsx:96-106` (`SupplierCard`, estilo `home.module.css`) é usado só em `src/app/especialidades/[group]/page.tsx:115`. Os dois recebem `PublicProvider`, levam para `/p/{slug}` e mostram foto, categoria, empresa, cidade, selo de verificado e avaliações, cada um com um visual. Só `PublicProviderCard` mostra preço inicial e o selo "Perfil demonstrativo".
- Causa provável: o card novo da home não substituiu o antigo da busca.
- Correção sugerida: o dono escolhe um visual. Depois, unificar no componente escolhido e incluir preço inicial e o selo de demonstração se forem mantidos. Risco: mudança visual em 3 rotas públicas. O cartão de `src/components/marketplace/providers.tsx:16` (`ProviderCard`, área logada do cliente) é outro caso, com favoritos e comparação, e fica fora deste achado.

### 8. Capacidade `logistics` sem leitor
- Severidade: baixa
- Perfil: fornecedor
- Rota: n/a
- Viewport: n/a
- Evidência: `grep -rn "logistics" src tests scripts supabase/migrations` só encontra o tipo e as definições em `src/lib/category-capabilities.ts:1,11-25` e o seed em `supabase/migrations/202610170001_decpro_category_workflows.sql:15`. Nenhum guarda, menu (`src/lib/portal-navigation.ts` usa `capability:"global_planning"` etc.) ou RPC consulta `logistics`. No banco de teste, `select count(*), count(*) filter (where capabilities::text like '%logistics%') from public.provider_category_capabilities` devolve 21 categorias, das quais 13 têm `logistics`.
- Causa provável: a capacidade foi planejada para um módulo de logística que não existe. A operação de cargas usa `inventory`.
- Correção sugerida: o dono decide se haverá módulo de logística. Se não, retirar `logistics` do tipo e das listas `extra` em `category-capabilities.ts` e criar uma migration nova que remova o valor de `provider_category_capabilities.capabilities`, sem reescrever a migration antiga. Risco: baixo, mas exige migration e mexe em configuração das categorias.

### 9. Scripts sem referência em `package.json`, CI, docs ou testes
- Severidade: baixa
- Perfil: n/a
- Rota: n/a
- Viewport: n/a
- Evidência: um laço `grep -rlF "<nome>" package.json .github docs scripts tests src .claude AGENTS.md` (sem contar `docs/audits/` e o próprio arquivo) roda sobre os 84 arquivos de `scripts/`. Sobram 6 sem referência, mencionados só em listas de hash de `docs/audits/decpro2-04/baseline.json`:
  - `scripts/audit-admin-env.mjs` (última alteração 2026-10-19)
  - `scripts/audit-discovery-support-hotfix.mjs` (2026-12-01)
  - `scripts/audit-landing-ui.mjs` (2026-12-01): audita a landing; checar se depende da landing antiga do achado 1
  - `scripts/audit-registration-reference.mjs` (2026-12-01)
  - `scripts/create-pwa-icons.mjs` (2026-10-15): gerou `public/pwa/*`
  - `scripts/inspect-macrophase-schema.mjs` (2026-10-15): inspeção pontual de schema
  
  Outros 52 scripts `audit-*` aparecem só em relatórios históricos de `docs/`, e nenhum roda em `npm run check` nem em `.github/workflows/check.yml`.
- Causa provável: scripts de auditoria pontual que ficaram no repositório.
- Correção sugerida: remoção segura para `inspect-macrophase-schema.mjs`, `audit-discovery-support-hotfix.mjs`, `audit-registration-reference.mjs` e `audit-landing-ui.mjs`, que são auditorias pontuais já registradas. O dono decide sobre `create-pwa-icons.mjs`, que regenera ícones, e `audit-admin-env.mjs`, que diagnostica o ambiente do admin. Os 52 `audit-*` documentados pedem decisão do dono sobre uma política de arquivamento. Risco: perder a capacidade de reproduzir uma auditoria antiga.

### 10. Rota `/cadastro/decoradora` só redireciona
- Severidade: baixa
- Perfil: visitante
- Rota: `/cadastro/decoradora`
- Viewport: n/a
- Evidência: `src/app/cadastro/decoradora/page.tsx:4` contém só `redirect("/para-fornecedores/cadastro")`. Os links internos para ela estão apenas na landing morta (`landing/depth.tsx:45`, `landing/sections.tsx:35`, `landing/showcase.tsx:159`). Ela não aparece no sitemap nem nos menus.
- Causa provável: o redirecionamento foi mantido para links antigos.
- Correção sugerida: o dono decide se ainda existem links externos (campanhas, e-mails) para a URL. Se não existirem, apagar junto com o achado 1. Se existirem, manter ou mover o redirecionamento para `next.config`/`proxy.ts`. Risco: 404 para links externos antigos.

### 11. Funções SQL sem chamada em `src`
- Severidade: baixa
- Perfil: n/a
- Rota: n/a
- Viewport: n/a
- Evidência: as funções abaixo existem no banco de teste (`select proname from pg_proc ...`) e não têm nenhum resultado em `grep -rlw <nome> src`:
  - `decpro_event_recommendations`, `decpro_recommendation_reasons`, `decpro_client_provider_partner`: só aparecem em `tests/event-intake.test.mjs` e `tests/macrophase-public.test.mjs`, ou em nenhum lugar. `/eventos/[id]/recomendacoes` usa `categoryOptions` e o componente `Recommendations`, não essas RPCs.
  - `decpro_discover_trusted_providers`, `decpro_partners`: só aparecem em testes e docs (`docs/PHASE-2.md`, `docs/PLATFORM-CONTROLS-HOTFIX.md`).
  - `decpro_planning_job_batch`, `decpro_run_all_planning_automations`, `decpro_admin_job_health` e `decpro_technical_retention` são jobs. `docs/PRODUCTION-RUNBOOK.md`, `docs/PHASE-3.md` e `docs/PRIVACY-DATA-MAP.md` os descrevem para execução agendada. O banco de teste não tem `pg_cron` (`select extname from pg_extension` não retorna nada), e a tabela `decpro_private.planning_job_state` tem 1 linha (o singleton do seed) e 0 escritas.
- Causa provável: RPCs substituídas por versões paginadas ou públicas; jobs previstos para um agendador ainda não configurado.
- Correção sugerida: não remover os jobs, porque retenção LGPD e automações de planejamento fazem parte do runbook de produção. Antes, o dono confirma se o agendamento roda em produção. Para as RPCs de recomendação e parceiros, o dono decide e, se aprovar, cria uma migration nova com `drop function` e ajusta os testes. Risco: alguma política RLS ou outra função chamar a RPC dinamicamente. A análise foi estática e não cobre RLS.

### 12. Restos de Assist/IA
- Severidade: baixa
- Perfil: n/a
- Rota: n/a
- Viewport: n/a
- Evidência:
  - `ls src/components/assist src/lib/assist`: não existem.
  - `grep -rniE "assist|openai|anthropic|llm|gpt|gemini" src` só encontra "Assistentes" como campo de formulário de maquiagem e cabelo (`category-capabilities.ts:18-19`, legítimo) e o comentário `src/components/home/sections.tsx:231` ("so search engines and AI assistants can quote them"), que é texto sobre SEO e não funcionalidade.
  - Banco de teste: nenhuma tabela `%assist%`, e as funções `decpro_assist_identity`, `decpro_take_assist_turn` e `decpro_assist_context` não existem. A migration `202611280004_romam_remove_assist.sql` já as removeu, junto com `decpro_private.assist_usage`.
  - `tests/remove-assist.test.mjs` é um guarda de regressão e deve ficar.
  - Os docs históricos que ainda citam Assist (`docs/setup.md`, `docs/PHASE-6-7.md`, `docs/MACRO-EVOLUTION.md` e outros 12) descrevem o estado da época, como prevê `PRODUCT.md`.
- Causa provável: remoção já concluída.
- Correção sugerida: nada a remover no app. Se o dono quiser, revisar `docs/setup.md` para deixar claro que o Assist foi retirado. O comentário da linha 231 pode ficar.

### 13. Tabelas sem uso
- Severidade: n/a
- Perfil: n/a
- Rota: n/a
- Viewport: n/a
- Evidência: das 84 tabelas de usuário, 40 não aparecem como literal em `src`. Para as 20 com zero escritas no teste (`event_crew`, `event_loads`, `event_load_items`, `operation_vehicles`, `event_tables`, `event_guest_groups`, `event_day_schedule`, `event_task_comments`, `event_task_attachments`, `event_site_support`, `event_site_support_messages`, `event_gift_reservations`, `inventory_movements`, `notification_preferences`, `platform_settings`, `provider_day_blocks`, `provider_partnerships`, `provider_review_reports`, `closed_accounts`, `planning_job_state`), todas, exceto `planning_job_state`, são lidas ou escritas por RPCs chamadas em `src`. Exemplos: `event_loads` via `decpro_operation_save`/`decpro_operations_page`, `provider_partnerships` via `decpro_request_partnership`, `event_site_support` via `decpro_start_site_support`. `planning_job_state` pertence ao job do achado 11.
- Causa provável: os módulos existem, mas o seed de QA não os exercita.
- Correção sugerida: não remover tabelas. Sugestão para o seed de QA: exercitar operação, mesas e suporte de sites, para que os outros agentes cubram esses fluxos.
