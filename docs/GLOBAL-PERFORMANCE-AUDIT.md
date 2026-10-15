# DecPro — fluidez global, navegação e performance percebida

Auditoria do Bloco H, realizada em 14/10/2026. Não houve deploy, aplicação remota de SQL nem alteração das migrations anteriores. Autorização, RLS, snapshots comerciais, confirmação financeira e buckets privados permanecem obrigatórios.

## Método e limites das medições

A referência **antes** foi coletada no build de produção anterior às mudanças deste bloco. O **depois** usa `next build` + `next start`, com o App Router real, Chrome a 390 × 844 e abertura direta das 21 rotas abaixo. Navegação interna usa os links reais. Os processos de QA usam portas 3110/3112/3113 e encerram somente seus próprios processos; o auditor não encerra o servidor de desenvolvimento do usuário em 3000.

`scripts/global-fetch-adapter.cjs` é um preload exclusivo dos auditores. Substitui requests Auth/PostgREST/Storage por DTOs sintéticos locais, com atraso de **120 ms por request de servidor**. O navegador também intercepta o transporte Supabase. Nenhuma chave real, token ou dado de cliente entra na evidência. As funções PostgreSQL, permissões e regras de negócio são verificadas separadamente pela suíte PGlite. O adapter não faz parte do produto, não remove os guards das páginas e não comprova latência/RLS do banco remoto.

Evidências: [antes em produção](audits/global-performance/before-production.json), [depois em produção](audits/global-performance/after-production.json), [depois em desenvolvimento](audits/global-performance/after-development.json). `calls` registra caminho, origem, prefetch, método e duração de cada request, sem headers privados. Aberturas frias limpam cache/cookies do navegador; o processo Next já está iniciado. Desenvolvimento inclui compilação das rotas e não equivale a produção.

`shell` é a primeira observação da sidebar/header ou formulário de autenticação; `content` é o primeiro título do conteúdo principal sem skeleton nesse bloco. Não é LCP, nem comprovação de que todos os cards secundários terminaram. A área privada aparece depois da autorização; o fallback inicial sem dados privados pode aparecer antes. Requests HTTP incluem assets e prefetch. JS é a soma de `encodedBodySize` observada pelo navegador, incluindo chunks compartilhados/prefetch; não é um tamanho exclusivo da rota. Uma rodada controlada não fornece p95, SLA ou capacidade de produção.

## Antes e depois por rota

| Rota | Shell ms antes → depois | Conteúdo ms antes → depois | Requests Supabase principais | Supabase + prefetch | HTTP total | JS KiB antes → depois |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| /entrar | 742 → 815 | 510 → 572 | 0 → 0 | 0 → 0 | 28 → 28 | 215 → 215 |
| /cadastro | 44 → 51 | 44 → 51 | 0 → 0 | 0 → 0 | 30 → 30 | 147 → 147 |
| /dashboard | 1075 → 838 | 1204 → 1145 | 13 → 13 | 22 → 20 | 35 → 32 | 241 → 219 |
| /eventos | 694 → 732 | 971 → 1033 | 9 → 9 | 23 → 11 | 38 → 28 | 235 → 223 |
| /eventos/novo | 868 → 715 | 870 → 1020 | 8 → 8 | 13 → 11 | 34 → 28 | 248 → 226 |
| /eventos/:evento | 1158 → 707 | 1295 → 1322 | 12 → 12 | 21 → 25 | 37 → 39 | 235 → 223 |
| /clientes | 708 → 711 | 837 → 1019 | 7 → 7 | 20 → 8 | 40 → 25 | 235 → 223 |
| /comercial | 878 → 724 | 878 → 1028 | 7 → 7 | 28 → 16 | 45 → 31 | 217 → 217 |
| /perfil-publico | 1299 → 717 | 1299 → 1334 | 17 → 17 | 35 → 23 | 47 → 31 | 221 → 223 |
| /profissional/navegar | 1027 → 715 | 1027 → 1019 | 9 → 9 | 13 → 19 | 31 → 28 | 220 → 222 |
| /profissional/parcerias | 1006 → 712 | 1006 → 1017 | 8 → 8 | 14 → 9 | 33 → 27 | 220 → 223 |
| /acervo | 705 → 721 | 956 → 1027 | 8 → 8 | 17 → 11 | 39 → 29 | 235 → 223 |
| /eventos/:evento/operacao | 852 → 719 | 854 → 1029 | 7 → 7 | 17 → 16 | 40 → 34 | 241 → 220 |
| /eventos/:evento/planejamento | 837 → 679 | 1260 → 1224 | 10 → 10 | 19 → 18 | 37 → 33 | 241 → 219 |
| /cliente | 586 → 597 | 844 → 1035 | 8 → 8 | 21 → 13 | 40 → 31 | 222 → 224 |
| /cliente/explorar | 593 → 584 | 844 → 855 | 6 → 6 | 20 → 7 | 40 → 27 | 220 → 222 |
| /cliente/explorar/fotografos | 587 → 581 | 877 → 884 | 6 → 6 | 28 → 7 | 48 → 27 | 220 → 222 |
| /cliente/profissionais/:provider | 597 → 585 | 845 → 858 | 14 → 14 | 29 → 20 | 42 → 33 | 221 → 222 |
| /cliente/conversas | 590 → 559 | 759 → 683 | 5 → 5 | 16 → 6 | 35 → 27 | 220 → 222 |
| /cliente/planejamento | 596 → 563 | 761 → 693 | 6 → 6 | 19 → 7 | 37 → 27 | 221 → 222 |
| /sitedoamor | 1333 → 744 | 1333 → 747 | 4 → 4 | 17 → 15 | 31 → 44 | 218 → 219 |

Admin `/sitedoamor` inclui redirecionamento para `/sitedoamor/empresas`; requests principais da URL original não incluem os requests da URL de destino. Totais registram ambos. Todos os números são amostras locais, sem promessa de melhoria proporcional remota.


O editor de perfil, detalhe do evento e painel profissional eram os maiores bloqueios de shell na amostra de produção. O perfil aguardava provider, contatos e dados do editor; o evento aguardava blocos secundários; o dashboard aguardava resumos independentes. Algumas durações de conteúdo permanecem semelhantes ou aumentam entre rodadas: streaming e novas ilhas têm custo, e estas execuções não isolam toda a variância de CPU. O ganho mais consistente é a continuidade do shell e a redução de trabalho especulativo.

## Navegação, layouts e feedback

- As páginas operacionais foram agrupadas em `src/app/(workspace)`. Os 61 módulos de página/layout/loading mudaram de localização física; suas URLs e entradas de Server Actions permanecem iguais. O layout autoriza identidade, tipo de conta e organização antes de entregar `WorkspaceFrame`. Clientes, profissionais independentes e administradores sem empresa conservam os guards próprios de suas páginas compartilhadas.
- `WorkspaceShell` tornou-se uma ponte de servidor com props mínimas: UUID, nome e empresa. SDK, tokens e objetos Auth não são serializados. `WorkspacePage` troca título/conteúdo dentro do frame persistente. O portal da cliente mantém seu layout existente. A verificação no navegador compara a identidade do nó real da sidebar entre módulos.
- `IntentLink` usa `next/link`, inicialmente `prefetch={false}`. Ponteiro de mouse/foco permite prefetch automático parcial da rota pretendida, respeitando `loading.tsx`. Aplicado a sidebars, navegação contextual/profissional, categorias, cards de providers, conversas, paginação e listas principais. Não há loop de prefetch de todos os registros. Links simples restantes conservam o comportamento nativo do Next; não foi prometido eliminar todo prefetch.
- `useLinkStatus` mostra um indicador local com transição de 160 ms, sem estado global de navegação. Skeletons aproximam dashboard, listas, marketplace, perfil, conversa, planejamento e formulário. Respeitam `prefers-reduced-motion`; a animação de fundo do skeleton não acrescenta espera à navegação.
- `loading.tsx` raiz é um fallback sem dados privados. Loadings de workspace/cliente/profissional/admin ficam dentro dos layouts. Os loadings operacionais não repetem a autenticação nem reconstroem um shell inteiro. A rota antiga de categoria `/cliente/[categoria]` e a canônica `/cliente/explorar/[categoria]` têm fallback de marketplace.
- As buscas de categoria/providers, localização, listas operacionais, profissionais e data de perfil usam `next/form`, preservando o App Router em GET. `prefetch={false}` e `scroll={false}` evitam trabalho antecipado indiscriminado e saltos ao aplicar filtros. Server Action forms e logout conservam sua semântica.
- Busca e filtros foram testados com query string, scroll e voltar. O diálogo monta seus campos quando aberto, conserva foco nativo, Escape e filtros. Não foi introduzido um debounce global nem cache de formulário entre usuários.

## Waterfalls e consultas

Depois dos guards obrigatórios, leituras independentes são paralelas. O dashboard separa `BusinessOverview`, recebíveis e planejamento em Suspense; contagens, próximos eventos e métricas comerciais usam `Promise.all`. A home da cliente entrega resumo/orçamento antes de próximos pagamentos, planejamento e conversas independentes. No evento, lookup de lead ocorre em paralelo com fotos/opções/planejamento, e resumo de intake tem Suspense. Configurações lê empresa e assinatura em paralelo. O editor de perfil deixa shell/título aparecerem antes do conteúdo do editor.

Não foi removida uma dependência verdadeira: Auth → tipo de conta → membership/organização ainda determina quais dados podem ser consultados. A centralização em `requireIdentity`, `getWorkspace`, `clientIdentity` e `accountType`, com React `cache`, já existia em parte no bloco anterior. Nesta auditoria não se atribui novamente aquele ganho nem se afirma redução de todos os requests principais. O cache vale para o render/request, sem resultado privado compartilhado entre pessoas.

| Área | Leitura/revisão | Resultado e limite |
| --- | --- | --- |
| Dashboard | COUNT head-only, próximos eventos limitados a 3, summaries RPC | Não carrega todos os registros para contar; painéis independentes |
| Eventos/clientes/acervo | `recordColumns`, filtros tenant, paginação servidor | Mantida paginação; actions de edição/exclusão deixaram de selecionar `*` para buscar o registro existente |
| Comercial | páginas de leads/propostas e métricas RPC | DTO paginado/ranking no banco; invalidações com efeitos cruzados conservadas |
| Marketplace | catálogo/ranking/availability/trust no servidor | Nenhum request por card para confiança, área ou disponibilidade; preview real de 2 |
| Perfil | provider, contato autorizado, apresentação, trust, portfolio/parceiros | Continua composto por vários DTOs autorizados; próximo candidato a consolidação somente após medição remota |
| Conversas | SELECT explícito, 40 mensagens, cursor `(created_at,id)` | Não baixa histórico inteiro; anteriores carregam progressivamente |
| Planejamento/operação | RPCs paginados, summaries agregados | Opções e páginas continuam limitadas; cálculos SQL precisam de planos reais em staging |
| Parcerias | status bilateral + página de 12 | Não expõe pending privados a terceiros; aceitação não virou otimização de client |
| Notificações/convidados | páginas no servidor | Mantidos limites e autorização por destinatário/evento |

Não foi encontrado N+1 de requests HTTP por card no catálogo. O bloco anterior já limitou o trust completo a 12 após ranking; este bloco elimina a geração de **12 DTOs completos para exibir apenas 2**. O motor ainda calcula prova mínima para ordenar candidatos elegíveis: isso é trabalho SQL que requer cardinalidade e `EXPLAIN (ANALYZE, BUFFERS)` reais antes de outro redesenho. Não foram criados índices especulativos.

## Preview de dois profissionais e migration necessária

Nova migration aditiva: [`202610130002_decpro_preview_performance.sql`](../supabase/migrations/202610130002_decpro_preview_performance.sql), para aplicação **manual após 202610130001**. Nenhuma migration anterior foi editada ou aplicada remotamente.

O retorno do catálogo é um objeto JSON com página de 12; `range` no SDK não limitaria os registros contidos nesse JSON. A nova RPC `decpro_discover_catalog_preview` exige identidade de cliente e reaproveita a discovery existente: mesmos filtros, orçamento, ranking, total, telemetria e autorização. Uma configuração local à transação reduz a página do motor a 2 e é restaurada antes do retorno. Páginas completas continuam com 12. Não cria tabelas, índices, ranking paralelo ou cron.

`discoverPreview` passa a chamar essa RPC. **O frontend de preview depende da aplicação manual dessa migration**; não usa fallback que voltaria a buscar 12. Testes SQL com candidatos adicionais comprovam igualdade dos primeiros dois DTOs, filtros/ordem/total, 2 chamadas ao trust completo versus 12, restauração da configuração e recusa a profissional/anon. Nenhuma operação financeira recebeu comportamento otimista.

## Componentes, bundles, imagens, fontes e Storage

Dados continuam em Server Components; o frame é uma pequena ilha com filhos RSC. Contexts carregam marcador de identidade/frame, não coleções privadas enormes. Busca/inputs têm estado local. Não se espalhou `memo()` sem evidência.

`ScannerLauncher` carrega o scanner por `dynamic import` somente ao abrir em operação. O dashboard não importa scanner. QR de etiquetas é gerado no servidor com `qrcode`; não existe biblioteca de QR/mapa/gráfico/editor pesado carregada globalmente no cliente. O diálogo mobile não monta os 14 campos antes de aberto. Upload/comparação existentes não justificaram nova biblioteca nem lazy load indiscriminado.

Imagens de cards continuam no pipeline privado WebP: versão original até 1600 px e thumbnail até 640 px. Cards assinam/carregam `.thumb.webp`, não o original de 1600. `ProviderPhoto` usa dimensões, `loading="lazy"`, `decoding="async"` e placeholder estável com fallback de erro; não atribui prioridade a 20 cards. O `<img>` é intencional para uma URL privada já reduzida, evitando recache público de assinatura no otimizador do Next. Não houve alteração de buckets públicos/privados ou conversão cega de toda imagem para Next/Image. Fotos maiores permanecem apropriadas ao detalhe/galeria. A amostra de benchmark usa providers sem foto: não mede egress de catálogo real com imagens; o auditor visual inclui fotos e falha de download.

`signedImages` reúne caminhos deduplicados/ordenados em uma assinatura de batch e reutiliza a mesma operação somente no render/request e na mesma instância do SDK, bucket e TTL. Marketplace, contratos e recursos operacionais usam o helper. URLs privadas não entram em cache global nem cache persistente entre sessões. Esse ganho é verificado pelo teste do batch, sem inventar contagem de assinatura em amostra sem imagens.

Google Sans Flex e Rufina continuam com `next/font`, assets locais e `display: swap`; interface pede subset latin. Não há request a Google Fonts no navegador normal. O aviso **Google Sans Flex fallback metrics** continua no Turbopack mesmo com `adjustFontFallback: false`: é ausência de métricas no loader instalado, não erro de request Auth/Supabase. Não se trocou a tipografia nem se alterou node_modules. `fonts`, bytes/duração e CLS constam nos JSONs. Swap evita esconder texto enquanto a fonte baixa, mas não garante zero mudança de métricas em todos os dispositivos; medir CLS/LCP real com textos e imagens representativos continua necessário.

## Sessão, listeners, Realtime, mutations e invalidação

`SessionBoundary` compartilha um único conjunto de listeners Auth/BroadcastChannel/focus/pageshow/visibility por árvore da mesma identidade. Páginas sob o frame mantêm boundary com UUID fresco, sem repetir os listeners da mesma sessão; divergência bloqueia os filhos antes de usar a árvore antiga. Verificações de foco/visibilidade simultâneas são coalescidas. Logout/troca de identidade remove canais e faz navegação completa para descartar Router Cache e closures privados: essa é uma transição de segurança intencional, distinta da navegação comum entre módulos.

Chat mantém um canal por conversa, cursor para histórico e polling de 15 s somente visível. Refresh concorrente é coalescido; sair da conversa remove canal, timer, listener de foco e assinatura Auth. Home/explorar/navegar/parcerias não abrem canal global de Realtime. A contagem remota de conexões/reconexões não foi medida.

`ActionForm` entrega rótulo local de operação (Salvando/Removendo/Criando), desabilita o submit e mantém proteção imediata por ref contra clique duplo. Inputs não bloqueiam a árvore inteira. Favorito invalida apenas favoritos e a página de perfil relacionada. O editor de proposta não chama outro `router.refresh()` depois da Server Action que já revalida. Refresh do RSVP que muda acesso/cookie foi conservado. Alteração de empresa revalida o layout persistente para atualizar nome/cabeçalho. Invalidações comerciais amplas com efeitos em contrato/evento/financeiro continuam onde a consistência exige.

Favorito e leitura de notificação são candidatos a UI otimista, mas o toggle de favorito atual não devolve estado canônico; este bloco priorizou feedback local e invalidação curta, sem apresentar uma confirmação falsa. Pagamentos, contratos, capacidade, reserva e segurança aguardam o banco. Não houve store global novo, service_role no navegador, cache privado entre usuários ou remoção de validações.

Foi instrumentada a identidade dos nós do shell, mutations DOM, long tasks, layout shifts e errors. Não se converte mutations em contagem de renders React, nem se declara React Profiler de produção: o build comum não oferece medidas de duração por componente. A investigação identificou listeners duplicados em boundaries aninhados e remount do shell, corrigidos na origem. Uma primeira versão de instrumentação React DevTools interferia no dev; foi retirada e as medições foram repetidas. QA dev usa `localhost` para respeitar a proteção de origem do HMR.

## Mobile, desenvolvimento e validação

Produção: **21 aberturas diretas + 12 transições internas**, zero issues/runtime errors/hydration warnings. As 7 transições operacionais preservaram o nó da sidebar; antes, as 7 remontavam. As 5 transições de cliente também preservaram o shell. Não houve reload de documento na navegação comum, busca ou filtros. Feedback visível nas transições: **3–175 ms**.

Interações reais no App Router: busca de categoria com scroll 120 → 120 px; filtros com 0 campos antes, 14 ao abrir e 0 após Escape; voltar restaura query; scanner sem download do chunk inicial e download somente ao abrir, com digitação manual disponível. Evidências em `interactions` do JSON de produção.

Throttling em produção: CPU 4×, latência 80 ms, download 200.000 B/s, upload 100.000 B/s. Em Explorar, shell 669 ms, conteúdo 1065 ms, load 2788 ms, CLS 0, 3 long tasks, zero overflow/hydration warnings. Referência antes: conteúdo 1225 ms, load 3166 ms. O primeiro fallback sem dados privados apareceu em 216 ms; não se trata de SLA. Fontes observadas em Explorar: 137.0 KiB, assets locais; não houve mudança de tipografia.

Desenvolvimento: **21 rotas, 12 transições, zero issues/runtime errors**, com mesmas interações válidas. A compilação inicial e chunks de desenvolvimento explicam parte da diferença abaixo. Dev foi medido sem throttling; o teste de CPU/rede é feito no build otimizado.

| Rota | Conteúdo dev ms | Conteúdo produção ms | JS dev KiB | JS produção KiB |
| --- | ---: | ---: | ---: | ---: |
| /dashboard | 1678 | 1145 | 1040 | 219 |
| /perfil-publico | 1783 | 1334 | 1049 | 223 |
| /cliente/explorar | 1193 | 855 | 1045 | 222 |
| /cliente/conversas | 979 | 683 | 1045 | 222 |
| /sitedoamor | 1824 | 747 | 255 | 219 |

Responsividade com componentes reais/CSS e fontes do build: **120 combinações de viewport + 62 interações do catálogo**, **90 combinações + 32 interações de cadastro/perfil/parcerias/sessão**, sem overflow ou HTML aninhado inválido nos checks. Regressão PortalShell: **74 verificações em 19 rotas**, acesso direto/refresh/links/voltar, zero hydration warnings e controle negativo reproduzindo a lógica antiga. Estes testes são fixtures de componentes; o auditor de performance acima executa as rotas Next reais.

Validação final: **445 testes**, lint e build de produção registrados nos logs `docs/audits/global-performance-final-{tests,lint,build}.log`. O build conserva o aviso de métricas de fallback de Google Sans Flex. Os testes não foram removidos. O teste adicional de documento dentro/fora do frame preserva um único main; a impressão de etiquetas oculta somente o chrome do workspace, conservando a página de QR. A [aceitação do build final](audits/global-performance/final-production.json) repetiu as 21 rotas e 12 transições sem errors/issues/hydration warnings; Chrome em mídia print confirmou 1 main, chrome oculto e conteúdo de etiquetas visível. Os números antes/depois acima são da rodada de medição, anterior apenas ao ajuste final de landmarks/impressão.


Reprodução:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
node scripts/audit-global-performance.mjs after production
node scripts/audit-global-performance.mjs after development
node scripts/audit-global-visual.mjs
```

Os auditores iniciam/encerram seus próprios servidores, usam apenas fixtures locais e não são smoke tests de contas reais. O modo dev usa `.next-audit-dev` para não compartilhar o lock/cache do servidor em 3000. Os testes antigos continuam existentes; o resolver `scripts/source-files.mjs` acompanha os módulos movidos, preservando os checks.

## Pendências e entrega dos 24 pontos

1. Rotas mais lentas: perfil/editor, detalhe de evento e dashboard na referência local; valores na tabela.
2. Causas: guard obrigatório seguido de dados secundários bloqueando shell, remount do chrome e prefetch de rotas sem intenção; perfil tem vários DTOs.
3. Requests: principais e totais com prefetch separados na tabela/evidência; não se apresenta toda redução como remoção de query principal.
4. Waterfalls: dashboard, home, lookup do lead, resumo do intake, empresa/assinatura e shell do editor tratados conforme descrito.
5. Duplicadas: listeners/verificação de sessão aninhados, refresh de proposta e assinatura de batch idêntico reduzidos; identity cache por render já existia em parte.
6. N+1: não encontrado HTTP por provider; enriquecimento excessivo do preview reduzido de 12 para 2 no SQL.
7. Server/Client: dados em RSC; frame, formulário, botão e scanner como ilhas; props privadas mínimas.
8. Lazy: scanner na operação; campos do diálogo sob demanda.
9. Imagens: thumbs WebP privados, lazy, dimensões e placeholder conservados; nenhum egress remoto medido.
10. Realtime: chat com canal/cleanup; sem canal global para todos os módulos.
11. Storage: batch/request cache com SDK/bucket/TTL, sem tornar buckets públicos.
12. Auth: guards mantidos, cache por render e boundary persistente com listeners coalescidos.
13. Refresh/revalidation: favorito restrito, refresh redundante de proposta removido, exceções de segurança mantidas.
14. Layouts: workspace e portal preservam chrome na navegação interna verificada.
15. Skeletons: raiz segura e geometrias por rota/painel, sem spinner global redundante.
16. Mobile: viewports, foco, filtros, teclado, cards, sessão e throttle documentados.
17. Dev/produção: rodadas separadas; compilação/HMR não usados para condenar infraestrutura.
18. Métricas: arquivos brutos antes/depois, mesma fixture/RTT e limites da comparação.
19. Restantes: latência de guards em abertura fria, vários RPCs de perfil, custo SQL de candidatos e requests secundários; nenhuma promessa de ganho em toda rota.
20. Infra/plano: CPU/memória/pool/IO/egress/MAU/Realtime e p95 reais pendem de staging/Dashboard; não há evidência para indicar troca de fornecedor/plano.
21. SQL: migration nova de funções para preview de 2, aplicação manual; sem índice especulativo ou aplicação remota.
22. Testes: suite completa e browser fixtures, sem remover regressões.
23. Lint: comando/resultado registrados abaixo.
24. Build: produção local verificada; aviso da fonte registrado separadamente.

Para a próxima medição real: latência de Auth e cada RPC, planos e cardinalidades do ranking/trust, assinaturas/egress com fotos reais, p50/p95 cold/warm sob concorrência, canal de conversa e RUM de LCP/CLS/INP. Esses dados permitem distinguir frontend, aplicação, banco, Storage e limite de infraestrutura sem presumir que trocar Supabase resolveria a lentidão.
