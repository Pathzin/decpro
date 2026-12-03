# Relatório de QA — 02/12/2026

Este relatório consolida o diagnóstico completo (`/QA MODO=completo`) e, mais abaixo, a correção em trilhas. O diagnóstico rodou na branch `qa/setup` (commit `106e02c`), servidor `next dev` em `http://127.0.0.1:3001` e projeto Supabase de **teste**, com os dados do seed de QA. Os dados de QA continuam no banco para inspeção; nenhum reset foi executado.

## Resumo executivo

- Nenhuma falha de isolamento ou autorização: 86 rotas privadas redirecionam sem login, clientes não abrem dados uns dos outros e o `share_planning` é respeitado (a cerimonialista vê convidados e presentes do cliente1; o DJ não vê os do cliente2).
- Dois erros de alta severidade fora das trilhas do dono: **dupla contagem em `/cliente/gastos`** (proposta aceita + contrato do mesmo fornecedor) e **chat da equipe atribuindo à cliente as mensagens da própria empresa**.
- Os painéis de cliente e fornecedor usam fundo `#F7F5EF` chapado e cards brancos, sem os degradês verdes da landing. Botões chegam a ficar a 4 px do texto.
- O painel do fornecedor tem só 3 menus para 21 categorias; módulos inúteis aparecem (Decoração na locação, Comercial duplicado) e faltam outros (eventos dos clientes para contratados).
- A vitrine não cumpre a meta de 2 toques até uma categoria no celular (o melhor caminho leva 3 toques e uma rolagem), os cards da busca têm 441 px e mostram preço e avaliações, e a galeria corta todas as fotos em 210 px de altura.
- O maior custo de banco é o Realtime sem filtro do inbox e `decpro_planning_dashboard` no ramo do cliente (147 a 311 ms).
- Há 4 grupos de remoção segura (landing antiga, `dashboard.tsx`, CSS órfão, scripts sem referência) e 7 itens que dependem do dono.

Relatórios completos por agente:
[visual](completo/visual/achados.md) · [fluxos](completo/fluxos/achados.md) · [fornecedor](completo/fornecedor/achados.md) · [vitrine](completo/vitrine/achados.md) · [segurança](completo/seguranca/achados.md) · [desempenho](completo/desempenho/achados.md) · [poda](completo/poda/achados.md) · [matriz de painéis](../matriz-paineis.md)

## Achados por severidade

### Alta

#### Dupla contagem no orçamento do cliente
- Perfil: cliente1 · Rota: `/cliente/gastos` · 390 px
- Evidência: [c1-gastos-apos-aceite-390.png](completo/fluxos/c1-gastos-apos-aceite-390.png). A proposta aceita (R$ 23.000) e o contrato ativo da mesma Couto Cerimonial (R$ 22.650) somam R$ 45.650.
- Causa provável: a deduplicação reconhece só o contrato ligado por `quote_id` (`supabase/migrations/202611280003_romam_proposal_expenses.sql:16`), e nenhum fluxo que cria contrato grava esse campo, inclusive "Registrar um contrato que fechei" (`202611280009_romam_contract_recognition.sql:44`).
- Correção sugerida: migration nova que vincule o contrato à proposta aceita do mesmo fornecedor e evento, e dedupe por fornecedor quando `quote_id` for nulo. Mexe em registro financeiro: precisa de revisão do dono.

#### Chat da equipe mostra mensagens da própria empresa como da cliente
- Perfil: equipe-cerimonial · Rota: `/conversas/<id>` · 390 px
- Evidência: [eq-chat-equipe-390.png](completo/fluxos/eq-chat-equipe-390.png)
- Causa provável: `src/components/marketplace/chat-window.tsx:115-116` decide o lado por `sender_user_id === userId`, não pelo lado da conversa.
- Correção sugerida: decidir o lado pela organização/lado do remetente.

#### Escolher uma categoria não lista ninguém sem cidade
- Perfil: anônimo e cliente1 · Rota: `/especialidades/[group]` · 390 px
- Evidência: [03b-especialidade-bartender-390-full.png](completo/vitrine/03b-especialidade-bartender-390-full.png)
- Causa provável: `src/app/especialidades/[group]/page.tsx:62` e `:90` exigem cidade.
- Correção sugerida: listar a categoria inteira e tratar cidade como filtro opcional (trilha d).

#### Galeria do perfil não funciona como feed
- Perfil: anônimo · Rota: `/p/<slug>` · 390 e 1440 px
- Evidência: [14-perfil-fotografo-galeria-390.png](completo/vitrine/14-perfil-fotografo-galeria-390.png), [17-perfil-fotografo-galeria-1440.png](completo/vitrine/17-perfil-fotografo-galeria-1440.png)
- Causa provável: altura fixa de 210 px com `object-fit: cover` (`src/components/growth/growth.module.css:1`, `src/components/growth/public-profile-view.tsx:27-41`); `<img>` simples, sem `srcset`.
- Correção sugerida: trilha c.

### Média

| Achado | Evidência | Causa provável |
| --- | --- | --- |
| Painéis sem a linguagem da landing (fundo chapado, sem degradê verde) | [cliente1-cliente-1440.png](completo/visual/cliente1-cliente-1440.png), [cerimonial-profissional-1440.png](completo/visual/cerimonial-profissional-1440.png) | `src/styles/base.css:3`, `src/styles/refresh.css` |
| Botão colado ao texto (~4 px) | [cerimonial-profissional-contratos-390-fim.png](completo/visual/cerimonial-profissional-contratos-390-fim.png) | ações sem `gap`/margem nos cards |
| `/cliente` em 390: 7 atalhos ocupam a primeira dobra e repetem a tabbar | [cliente1-cliente-390-dobra.png](completo/visual/cliente1-cliente-390-dobra.png) | grade de atalhos do dashboard do cliente |
| Três estilos de botão primário, um com hex fixo | [cerimonial-profissional-perfil-1440.png](completo/visual/cerimonial-profissional-perfil-1440.png) | `profile-editor.module.css:57` |
| Contraste abaixo de AA (`--ink-2` sobre linen: 4,38–4,49; eyebrow do admin: 3,22) | [anonimo-home-1440.png](completo/visual/anonimo-home-1440.png) | `src/styles/tokens.css` |
| Data do evento quebrada "02/05/202 / 7" em 1440 | [cliente1-cliente-1440.png](completo/visual/cliente1-cliente-1440.png) | `dashboard.module.css:37` |
| Contratados (exceto cerimonial) sem item de menu para o planejamento compartilhado | [dj-planejamento-url-direta-390.png](completo/fornecedor/dj-planejamento-url-direta-390.png) | `src/lib/portal-navigation.ts:16` |
| Contrato do fornecedor "Sem evento", sem status do compartilhamento | [ceremonial-contrato-detalhe-390.png](completo/fornecedor/ceremonial-contrato-detalhe-390.png) | detalhe do contrato do profissional |
| Acesso do contratado vale para todos os eventos do cliente e não expira em `completed`/`breached` (pelo código) | — | `supabase/migrations/202612010001_romam_contract_planning_access.sql:14-18` ignora `client_contracts.event_id` |
| Dashboard da cerimonialista com "agenda livre" e 0 eventos apesar do contrato | [cer-dashboard-390.png](completo/fluxos/cer-dashboard-390.png) | `src/app/(workspace)/dashboard/page.tsx:22-25` lê só `events` |
| DJ em `?tab=guests` vê erro técnico sobre migration | [dj-c2-guests-url-direta-390.png](completo/fluxos/dj-c2-guests-url-direta-390.png) | `src/components/planning/planner.tsx:77` |
| Composer do chat coberto pela barra inferior em 390 | [flo-chat-botao-enviar-coberto-390.png](completo/fluxos/flo-chat-botao-enviar-coberto-390.png) | barra fixa sem `padding-bottom` no chat |
| Ampliar foto abre o arquivo em outra aba | [16-ampliar-nova-aba-390.png](completo/vitrine/16-ampliar-nova-aba-390.png) | `public-profile-view.tsx:37` |
| Dois cards de fornecedor divergentes, com preço, avaliações e foto recortada | [08-buscar-cards-390.png](completo/vitrine/08-buscar-cards-390.png), [11-especialidade-fotografos-cards-1440.png](completo/vitrine/11-especialidade-fotografos-cards-1440.png) | `src/components/growth/public-provider.tsx:4`, `src/components/home/sections.tsx:96-106` |
| Prévia de envio de foto recorta em 4:3 e não corresponde ao perfil | [21-fornecedor-previa-upload-9x16-390.png](completo/vitrine/21-fornecedor-previa-upload-9x16-390.png) | `profile-editor.module.css:24,120`, `profile-media.tsx:11-27` |

### Baixa

- Acesso negado aparece como "Confira sua conexão" ou "confira se a migration operacional foi aplicada", com HTTP 200 (`src/app/cliente/error.tsx:8`, `src/components/workspace/error.tsx:6`). Não revela se o registro existe. Evidência: [c2-proposta-c1.png](completo/seguranca/c2-proposta-c1.png).
- O papel `member` tem o mesmo acesso que `owner` (financeiro, configurações, conversas do dono). Precisa de decisão de produto. Evidência: [eq-configuracoes.png](completo/seguranca/eq-configuracoes.png).
- `handle_new_user` e `rls_auto_enable` (SECURITY DEFINER) aceitam EXECUTE de `anon`, sem efeito prático; endurecer com `revoke execute`.
- Foco na sidebar escura com 2,59:1; tabbar com rótulos truncados e gap de 3 px; alvos menores que 44 px; "Instalar Romam" solto no fim das telas de painel.
- Aba "Decoração" para locação (`eventos/[id]/page.tsx:18,32`); "Comercial e clientes" duplica "Orçamentos" em beleza e demais.
- Texto do fornecedor manda "gere o contrato", mas o site só sinaliza contrato assinado (`flo-propostas-390.png`).
- Proposta continua "Rascunho" depois de "Salvar e enviar" até recarregar (`src/app/comercial/actions.ts:41`).
- "Data do contrato" em UTC (03/12 em vez de 02/12).
- `/buscar?categoria=dj` ignora o filtro: a página lê `category`.
- Títulos "Portfólio" e "Avaliações" com 14 px contra 22,4 px de "Sobre"; "1 profissionais" em `/[category]/[region]`.

## Matriz de painéis por tipo de fornecedor

A matriz completa, com módulos úteis, inúteis e faltantes e a proposta de configuração em TypeScript, está em [matriz-paineis.md](../matriz-paineis.md). Resumo dos 8 arquétipos:

| Arquétipo | Categorias | Esconder | Acrescentar |
| --- | --- | --- | --- |
| A. Cerimonial | ceremonial | — | status do compartilhamento no contrato |
| B. Espaço e gastronomia | venue, buffet, cooks, sweets, bartender | — | eventos dos clientes, contagem de convidados sem nomes, operação |
| C. Foto e vídeo | photographer, filmmaker | — | eventos dos clientes, entrega pós-evento |
| D. Música | dj, band | — | eventos dos clientes, operação |
| E. Decoração e flores | decorator, florist | — | eventos dos clientes |
| F. Locação com acervo | furniture_rental, car_rental, lighting, formalwear | aba Decoração | eventos dos clientes |
| G. Beleza | makeup, hairdressers | "Comercial e clientes" duplicado | eventos dos clientes |
| H. Demais | invitations, security, other | "Comercial e clientes" duplicado | eventos dos clientes |

Hoje existem só 3 menus (`src/lib/portal-navigation.ts:4-33`): cerimonial, categorias com acervo e um básico para as outras 15.

## Vitrine e busca

| Origem (390 px) | Toques até a lista de Bartender | Digitação | Rolagens |
| --- | --- | --- | --- |
| `/buscar` | 3 | 0 | 1 (+1 no seletor nativo) |
| `/especialidades` | 4 | 1 | 3 |
| `/` pela busca | 5 | 2 | 1 |
| `/` pelo catálogo | 6 | 1 | 3 |

- `/buscar` usa um `<select>` nativo com 22 opções; nenhuma categoria visível sem abrir o seletor.
- Card de `/buscar`: 441 px de altura, cerca de 1,8 card por tela; mostra categoria, empresa, responsável, cidade, selo, avaliações e preço "a partir de". Nenhum card mostra descrição.
- Perfil público: fotos 308x210 (390) e 345x210 (1440); uma foto 4:5 mostra 55% da altura; o portfólio começa em y = 1087.

## Desempenho (linha de base)

Medido em `next dev` (não produção), 1 aquecimento e mediana de 3. Dados brutos em [medicoes-antes.json](completo/desempenho/medicoes-antes.json).

| Medida | Valor |
| --- | --- |
| `/` | 220 ms, 218 KB de HTML |
| `/buscar` | 238 ms, 55 KB |
| `/p/<slug>` | 133 ms, 44 KB |
| `/cliente`, `/profissional`, `/dashboard` (DOMContentLoaded) | 578, 343 e 366 ms |
| JS por rota (bruto/gzip) | máx. 946/341 KB em `/profissional/perfil`; `/` 880 KB; base comum 556 KB |
| `decpro_planning_dashboard` | 427 s acumulados, média 44,8 ms, máx. 2,8 s; ramo cliente 147–311 ms contra 2,2 ms no ramo organização |
| `decpro_message_inbox_state` | 56–126 ms, 2.071 blocos por chamada |
| Realtime `list_changes` | 604 s acumulados, 83,9 mil chamadas |
| `decpro_public_profile` | média 103 ms |

Propostas, por impacto: junção direta pelo usuário em `decpro_planning_dashboard` mais índice `event_tasks(event_id,status,due_date,id)`; filtrar `decpro_message_inbox_state` e as assinaturas Realtime de `message-inbox-live.tsx:47-49` pelo usuário; buscar parceiros a partir de `provider_partnerships`; tirar o cliente Supabase do bundle de `/`; unificar as 5 idas e voltas de `src/lib/auth.ts`; índice parcial de `planning_reminders`; 7 índices de chave estrangeira. SQL completo no [relatório de desempenho](completo/desempenho/achados.md).

## Candidatos a remoção

| Candidato | Evidência | Classificação |
| --- | --- | --- |
| Landing antiga: 15 arquivos em `src/components/landing/` + `ui/tilt.tsx`, `ui/tilt-scope.tsx` (~680 linhas) | nenhum import em produção; 7 testes leem os arquivos | remoção segura (ajustar testes) |
| `src/components/dashboard.tsx` | nenhum importador | remoção segura |
| `src/components/landing/footer.module.css` | footer usa `home.module.css` | remoção segura |
| `marketplace/category-discovery.*` + `scripts/category-preview.mjs` | usados só entre si | remoção segura |
| 4 scripts sem referência (`inspect-macrophase-schema`, `audit-discovery-support-hotfix`, `audit-registration-reference`, `audit-landing-ui`) | sem referência em `package.json`, docs ou CI | remoção segura |
| `src/lib/notifications/delivery.ts`, "Instalar Romam", capacidade `logistics`, `/cadastro/decoradora`, 5 funções SQL sem chamada, scripts de PWA/admin | ver [poda](completo/poda/achados.md) | decisão do dono |

Assist e IA já foram removidos; `tests/remove-assist.test.mjs` fica como guarda.

## Funcionalidades que faltam

- Item de menu "Eventos dos clientes" para contratados que não são cerimonial, com o status do compartilhamento e link a partir do contrato.
- Contagem de convidados sem nomes para espaço e gastronomia.
- Visualizador de fotos em tela cheia, com gesto no celular.
- Categoria sem cidade obrigatória; cidade do evento do cliente pré-preenchida no catálogo.
- Envio de várias fotos de uma vez, com prévia fiel ao perfil.
- Entrega pós-evento para foto, vídeo e convites.

## Plano de correção em trilhas

Ordenado pelo impacto nos objetivos do dono. Limite da noite: 5 PRs e 4 horas, então d0 e d formam uma única trilha.

1. **a. `qa/visual-paineis`** — fundo e linguagem visual dos painéis de cliente e fornecedor com tokens da landing (degradês verdes, hierarquia), espaçamento entre botões, responsividade.
2. **b. `qa/painel-por-tipo`** — navegação configurada por arquétipo em `src/lib/panel-archetypes.ts`; esconder módulos inúteis; cerimonialista com convidados, presentes e planejamento, respeitando `share_planning`.
3. **c. `qa/perfil-feed`** — portfólio e perfil público em feed: imagens grandes com proporção preservada, visualizador em tela cheia com gesto, `next/image` com lazy loading, esqueleto, prévia fiel no envio.
4. **d0 + d. `qa/busca-categorias`** — card enxuto (foto, nome, categoria, cidade, descrição de 1–2 linhas, "Ver perfil"); faixa horizontal de categorias com folha "ver todas" e busca, no máximo 2 toques.
5. **e. `qa/desempenho-poda`** — índices e consultas com medição antes e depois; remoções seguras em commit separado.

Fora das trilhas desta noite e recomendados a seguir: a dupla contagem em `/cliente/gastos` (registro financeiro, exige decisão do dono), o lado das mensagens no chat da equipe e o escopo do acesso do contratado por `client_contracts.event_id`.

## Permissões e limitações do diagnóstico

- Nenhum comando foi negado na sessão principal. O agente de fluxos relatou consultas ao banco (definição de funções e contagens) bloqueadas e confirmou esses pontos pela interface e pelas migrations; ver [permissoes-pendentes.md](../permissoes-pendentes.md).
- O servidor de desenvolvimento de outra worktree (`main`) estava ativo em outra porta e foi preservado; a porta 3001 estava livre.
- Não cobertos: estados de erro e carregamento em todas as rotas, leitor de tela, cadastro de conta nova, server actions com IDs de outra empresa, `scripts/audit-security.mjs` e `audit-global-performance.mjs`, presentes com itens (o seed não cria), 14 categorias só pelo código.
- Os prints foram reduzidos com sharp (paleta PNG) de 41,1 MB para 12,5 MB.
