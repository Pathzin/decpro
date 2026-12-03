# QA Romam: 2ª rodada (03/12/2026)

Rodada de correções sobre o diagnóstico de 02/12 ([relatório anterior](../2026-12-02/relatorio.md)). Trilhas f a l, cada uma em branch `qa/*` com PR para `qa/setup`. Nada foi feito em `main`, nada foi mergeado e não houve deploy. O reset não foi executado. Migrations novas foram aplicadas **somente no banco de teste**.

Prints de antes e depois ficam na pasta de cada trilha, dentro da branch do PR:

| Trilha | Pasta | Branch |
| --- | --- | --- |
| f, h | `docs/qa/2026-12-03/f-chat-equipe/` | `qa/chat-equipe` |
| g, j | `docs/qa/2026-12-03/g-acesso-contratado/` e `docs/qa/2026-12-03/j-planejamento/medicoes.md` | `qa/acesso-planejamento` |
| k | `docs/qa/2026-12-03/k-gastos/` | `qa/gastos-dupla-contagem` |
| l | `docs/qa/2026-12-03/l-papel-member/` | `qa/papel-member` |
| i | `docs/qa/2026-12-03/i-verificacao/` | `qa/verificacao-mobile` |

## PRs abertos

Limite da rodada: 5 PRs. Foram abertos 5. Todos passaram pelo agente `qa-revisor`, que tem acesso somente de leitura.

| PR | Trilhas | Revisão | `npm run check` |
| --- | --- | --- | --- |
| [#6](https://github.com/Pathzin/decpro/pull/6) `qa/chat-equipe` | f, h | Rejeitado uma vez: o contador do inbox ficava desatualizado após a leitura. Aprovado após correção. | exit 0, 745/745 |
| [#7](https://github.com/Pathzin/decpro/pull/7) `qa/acesso-planejamento` | g, j | Rejeitado uma vez: prints iguais, estados de interface faltando, patch não idempotente e trigger sem teste. Aprovado após correção. | A 1ª execução falhou (desempate aleatório num teste novo). A 2ª deu exit 0, 748/748. |
| [#8](https://github.com/Pathzin/decpro/pull/8) `qa/gastos-dupla-contagem` | k | Rejeitado uma vez: um contrato cancelado ou contestado escondia a proposta, e a ambiguidade só era checada de um lado. Aprovado após correção. | 742/742 na 1ª versão. Após a revisão, exit 0, 744/744. |
| [#9](https://github.com/Pathzin/decpro/pull/9) `qa/papel-member` | l | Rejeitado uma vez (crítico): o wrapper definer em `decpro_financial_summary` vazava totais entre empresas, e `/contratos` quebrava para o member. Aprovado após correção. | A 1ª execução falhou (a mensagem de erro do tenant mudou). Depois: 744/744. Após a revisão, exit 0, 746/746. |
| [#10](https://github.com/Pathzin/decpro/pull/10) `qa/verificacao-mobile` | i | Rejeitado uma vez: "Ver agenda" perdeu a centralização e o breakpoint do chat estava errado. Aprovado após correção. | 739/739 na 1ª versão. Após a revisão: exit 0, 739/739. |

Os PRs #1 a #5, da rodada anterior, continuam abertos e sem mudanças nesta rodada.

## O que melhorou

### f. Chat da equipe: lado de cada mensagem

Antes, as mensagens enviadas por outro membro da empresa apareciam do lado da cliente. Agora o lado vem de `sender_provider_id` (`src/lib/chat-side.ts`), que compara a mensagem com a empresa de quem está lendo. O leitor de tela anuncia "Você", "Sua equipe" ou o nome do remetente. O recibo "Lida" segue o lado.

Testes em `tests/chat-side.test.mjs`: cliente, membro da equipe e conversa entre dois fornecedores.

### h. Realtime do inbox

Antes, o painel assinava as mudanças de todas as conversas da plataforma. A RLS do Realtime já barrava o conteúdo, mas cada evento custava processamento. Agora a assinatura escuta só `planning_reminders` com `recipient_user_id=eq.<usuário>`. O contador é atualizado depois que a pessoa lê as mensagens.

Teste em `tests/inbox-realtime.test.mjs`: o usuário A não recebe o aviso do usuário B.

### g. Acesso do contratado ao planejamento

Antes, o fornecedor contratado via todos os eventos da cliente e continuava vendo depois do fim do contrato. Agora o contrato se liga a **um** evento (`client_contracts.client_event_id`). O acesso exige esse evento e `status='confirmed'`, então termina quando o contrato é concluído, cancelado ou contestado.

Quando a cliente tem só um evento, o vínculo é automático: um trigger cuida dos contratos novos e um backfill cuida dos existentes. Com vários eventos, a cliente escolhe o evento no contrato. A guarda de imutabilidade dos contratos assinados passou a aceitar `client_event_id` e `share_planning`.

Testes: 8 em `tests/contract-event-access.test.mjs`, entre eles contrato assinado, trigger, segundo fornecedor e contrato encerrado.

### j. Painel de planejamento da cliente

Medições com EXPLAIN no banco de teste, mediana de várias execuções (`j-planejamento/medicoes.md`):

| Ramo | Antes | Depois |
| --- | --- | --- |
| Cliente | 27,0 ms, 387 buffers | 10,7 ms, 138 buffers |
| Empresa | (inalterado) | 3,0 ms, 35 buffers |

A faixa de 150 a 310 ms do diagnóstico incluía a rede até o Supabase. A função nova devolve o mesmo resultado que a antiga; um teste de equivalência confere isso. Foi criado o índice `event_tasks_event_status_due`.

### k. Dupla contagem em `/cliente/gastos` (decisão do dono, opção A)

A tabela privada `decpro_private.contract_quote_links` liga o contrato à proposta aceita do mesmo cliente, fornecedor e evento. A proposta só é escondida enquanto o contrato ligado está em vigor (`confirmed`, `completed` ou `breached`) e sem contestação. Se o contrato é cancelado ou contestado, a proposta volta a contar. Um contrato posterior pode assumir a ligação. Pares ambíguos ficam sem ligação. Nenhum registro foi alterado ou apagado.

Caso Couto Cerimonial: soma **R$ 22.650**, e não R$ 45.650 (teste em `tests/contract-quote-link.test.mjs`).

No banco de teste foram ligados 2 pares, Couto e o DJ de cliente2. O comprometido de cliente1 ficou em R$ 26.650 e o disponível em R$ 58.350.

### l. Papel member (decisão do dono, opção A)

O member não vê Financeiro nem Configurações:
- o menu esconde os dois itens;
- as páginas redirecionam para `/dashboard`;
- o dashboard não mostra recebimentos nem pagamentos pendentes;
- a aba Financeiro do evento some;
- `/contratos` não carrega o resumo de recebíveis.

No banco:
- `decpro_receivables_summary` e `decpro_update_settings` recusam o member;
- uma política restritiva em `transactions` vale para leitura e escrita;
- `decpro_financial_summary` é invoker e já devolve zeros pela RLS.

A criação de empresa pelo admin gravava o dono com o papel padrão `member`. Agora grava `owner`, e empresas sem dono promovem o membro mais antigo.

Gestão de equipe: o app não tem essa tela hoje (membros são adicionados pelo admin da plataforma), então não houve o que esconder.

Testes: 7 em `tests/member-role.test.mjs`, entre eles o de um usuário de outra empresa.

### i. Verificação das trilhas c e d, login admin e telas da equipe

Corrigido no PR #10, só CSS:
- **Chat da cliente a 390 px:** a página tinha 406 px de largura. O cabeçalho móvel puxava 16 px para fora do `main` sem padding.
- **"Ver detalhes →" em `/cliente/gastos`:** o texto ficava espremido no círculo de 30 px do chevron genérico de `.main details`.
- **Links de texto do dashboard:** "Ver agenda", "Ver todos" e "Ver eventos" tinham 19 a 21 px de altura e passaram a 24 px (WCAG 2.5.8). "Ver agenda" continua centralizado.

Verificado sem necessidade de mudança:
- **Login admin** (320, 390, 768 e 1440): sem estouro, com rótulos, foco visível.
- **Telas da equipe a 320 px**: `/dashboard`, `/conversas`, `/conversas/[id]`, `/eventos`, `/calendario`, `/contratos`, `/comercial`, `/comercial/propostas`, `/notificacoes`, `/perfil-publico` e `/profissional/planejamento`. Nenhuma estoura a página. As abas de `/comercial` e `/perfil-publico` rolam dentro da própria nav.
- **Teclado:** as primeiras 8 paradas de Tab em 9 telas da equipe e da cliente mostram indicador de foco.
- **Movimento reduzido (emulado):** nenhuma animação infinita.
- **c, visor do portfólio** (`qa/perfil-feed`, 320 px):
  - Enter abre o `<dialog>` com foco em "Fechar";
  - as setas trocam a foto ("Foto 2 de 10");
  - o Tab fica preso no diálogo;
  - Esc fecha e devolve o foco à foto;
  - sem estouro.
- **d, seletor de categorias** (`qa/busca-categorias`, 320 px):
  - Enter em "Ver todas" abre o popover;
  - o Tab entra na lista com foco visível;
  - a busca filtra (por exemplo, "bart" deixa 1 categoria);
  - com movimento reduzido, a transição vai a 0 s;
  - o 1º Esc limpa o campo de busca (comportamento nativo) e o 2º fecha e devolve o foco ao botão;
  - `/buscar`, `/especialidades` e `/cliente/explorar` sem estouro e sem alvos menores que 24 px.

## O que foi removido

Nada nesta rodada. Nenhum código, registro financeiro, contrato, proposta ou dado de usuário foi apagado. No banco de teste houve três operações:
- foi apagada uma versão anterior da tabela `decpro_private.contract_quote_links`, que continha só vínculos de teste;
- o wrapper de `decpro_financial_summary` foi desfeito;
- foi criado o segundo evento de cliente1, "Chá de panela de Mariana", para testar o acesso por evento.

## Migrations pendentes para produção

Todas foram aplicadas só no banco de teste. Aplicar em ordem, depois das pendentes da rodada anterior (`202611300001` e `202612030001`, PR #5).

| Migration | PR | Antes de aplicar em produção |
| --- | --- | --- |
| `202612030002_romam_contract_event_access.sql` | #7 | O backfill liga só contratos confirmados de clientes com um único evento. Os demais contratos ficam sem acesso ao planejamento até a cliente escolher o evento. |
| `202612030003_romam_client_planning_dashboard.sql` | #7 | Cria um índice em `event_tasks`. Em tabela grande, avaliar `create index concurrently` fora da migration. |
| `202612030004_romam_contract_quote_link.sql` | #8 | Faz backfill dos vínculos. Conferir a soma de algumas clientes antes e depois. |
| `202612030005_romam_member_role.sql` | #9 | Confirmar que toda empresa tem `owner` ou `admin`; a migration promove o membro mais antigo onde não houver. Confirmar também que `decpro_receivables_summary` e `decpro_update_settings` são `security definer` em produção, porque o loop pula sem aviso uma função que não seja e o member ficaria sem bloqueio. |

## Decisões pendentes do dono

- **l:** o member ainda vê `/contratos`, com valores, e a aba "Orçamento" do evento. Isso deve ficar só para gestores?
- **l:** o member perdeu a única tela onde editava o próprio nome, que fica em Configurações. Mover essa edição para o perfil?
- **k:** uma proposta ligada a um evento não se liga a um contrato sem evento. Contratos do portal e contratos registrados pela cliente não têm evento, então nesses casos a dupla contagem continua.
- **k:** se o contrato A é contestado, o B assume a proposta. Se depois a contestação de A é retirada, os dois contratos contam. Os dois são contratos reais.

## Falhas e decisões

- Cada trilha falhou no check no máximo uma vez. Nenhuma foi abandonada.
- Enquanto o PR #9 não entrar, o banco de teste tem a migração do papel member e as outras branches não têm o código correspondente. Por isso o dashboard do member (equipe-cerimonial) mostra "Vamos tentar novamente" nas outras branches. Isso é esperado. Os prints da trilha i usam o dono.
- `cut` em `.env.qa` foi negado. Foi o comportamento esperado; registrado em `docs/qa/permissoes-pendentes.md`.

## O que não foi verificado

- **Realtime no navegador:** o inbox local não atualizou em tempo real nem antes nem depois da mudança (problema anterior a esta rodada). O filtro foi provado com supabase-js no teste, não no navegador.
- **j:** o painel de uma cliente que também opera uma empresa.
- **l:** a função de criação de empresa que só existe em produção (`enabled_original_create_organization`), que não está no repositório.
- **i:**
  - o foco do campo de local em `/cliente/explorar` depende de um anel claro no formulário (alfa 0,14): é visível, mas fraco, e ficou como está;
  - entre 701 e 768 px o cabeçalho do chat continua recuado como antes;
  - leitores de tela reais (NVDA ou VoiceOver) não foram usados, só a árvore de acessibilidade e o teclado.
- **Desempenho em produção:** as medições de j são do banco de teste.
