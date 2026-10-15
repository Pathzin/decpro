# Fase 1 — Parte 2: Comercial

## Aplicação manual

Aplicar **somente** `supabase/migrations/202610080003_decpro_commercial.sql` no SQL Editor do Supabase, após as migrations anteriores, incluindo a Parte 1 já aplicada. Esta tarefa não executou SQL remoto. Publicar o frontend junto com a migration. Nenhuma migration anterior foi modificada e não há remoção de dados.

## Estruturas reutilizadas

Clientes continuam em `clients`, eventos em `events`, pedidos em `supplier_requests`, propostas em `quotes` e seus itens em `quote_items`. Reutilizamos `event_intake_options`, `organizations`, `organization_members`, `profiles`, `client_profiles`, `provider_profiles`, conversas existentes e recursos do acervo/catálogo. Checklist, contratos existentes e financeiro da Parte 1 permanecem independentes e preservados.

O CRM pertence à organização ativa, inclusive profissionais vinculados a ela. O botão de solicitar orçamento aparece para providers vinculados a uma organização: profissionais independentes sem organização conservam o chat existente. Não criamos automaticamente organizações nem alteramos o tipo de conta/autenticação para habilitar CRM a essas contas.

## Tabelas novas

- `commercial_leads`: oportunidade; relacionamentos opcionais com cliente, evento, provider e conversa; origem, estágio, responsável, valor estimado, data, cidade, observações, próximo contato, prioridade, perda e leitura de notificações.
- `commercial_activities`: atividades e trilha de auditoria numa única tabela, com autor, responsável, data, detalhes e chave de operação. O histórico não oferece edição ou exclusão autenticada.
- `quote_versions`: snapshots imutáveis de cada versão enviada, vinculados à proposta já existente. Não duplica o cadastro da proposta ou do cliente.

## Colunas novas em tabelas existentes

| Tabela | Colunas |
| --- | --- |
| supplier_requests | lead_id, provider_id, client_user_id, request_key, request_data |
| quotes | is_commercial, lead_id, client_id, recipient_user_id, provider_id, proposal_state, current_version, description, terms, suggested_deposit, issued_at, accepted_at, accepted_by, accepted_version, external_response_at, response_note, response_reason, creation_key |
| quote_items | discount |

Evento/fornecedor de uma solicitação e evento de um orçamento podem ficar vazios somente nos novos tipos comerciais, com constraints condicionais preservando os requisitos legados. Os estados operacionais dos eventos são preservados. O catálogo de estágios da Parte 1 recebe apenas `novo_lead`; a coluna existente `orcamento` continua válida.

## RPCs e funções

RPCs autenticadas novas, sempre com autorização no banco:

- `decpro_save_lead`, `decpro_move_lead`, `decpro_read_commercial_lead`, `decpro_add_commercial_activity`.
- `decpro_save_commercial_event`: envolve a RPC original de intake, vinculando o lead existente sem duplicá-lo. A implementação de `decpro_save_event_intake` não é recriada.
- `decpro_request_commercial_quote`: pedido, lead e conversa numa transação.
- `decpro_create_proposal`, `decpro_save_proposal`, `decpro_send_proposal`, `decpro_revise_proposal`, `decpro_respond_proposal`, `decpro_cancel_proposal`.
- `decpro_commercial_members`, `decpro_commercial_leads_page`, `decpro_commercial_metrics`, `decpro_commercial_lead_detail`, `decpro_proposals_page`, `decpro_proposal_detail`, `decpro_proposal_status`.

Helpers de leitura, snapshot, auditoria e triggers ficam na mesma migration. Helpers internos não recebem EXECUTE autenticado. `decpro_quote_totals` é evoluída de forma compatível: cálculos legados mantêm seu comportamento; itens comerciais consideram descontos e exigem os guards novos.

Funções auxiliares novas: `decpro_commercial_quote_reader`, `decpro_commercial_audit`, `decpro_commercial_lead_guard`, `decpro_commercial_activity_touch`, `decpro_commercial_lead_history`, `decpro_event_commercial_lead`, `decpro_commercial_quote_guard`, `decpro_commercial_request_guard` e `decpro_proposal_snapshot`. Somente o helper de leitura tem EXECUTE autenticado; ele também valida o destinatário/tenant.

## Rotas e componentes

Rotas profissionais: `/comercial`, `/comercial/leads`, `/comercial/leads/novo`, `/comercial/leads/[id]`, `/comercial/pipeline`, `/comercial/propostas`, `/comercial/propostas/[id]`.

Rotas da cliente: `/cliente/propostas`, `/cliente/propostas/[id]`, `/cliente/profissionais/[id]/solicitar-orcamento`.

Componentes em `src/components/commercial`: navegação/paginação, editor de lead, pipeline, lista/editor/apresentação de proposta, impressão e registro de leitura/visualização. `ClientIntake` foi extraído do wizard para ambos usarem exatamente o mesmo formulário e pesquisa de cliente. Os shells existentes são reutilizados.

## CRM

Leads manuais aceitam cliente existente ou externo, sem exigir Auth da cliente. Um evento finalizado gera/vincula um lead; rascunhos não geram oportunidades. Eventos históricos finalizados são vinculados na migration. A criação de evento a partir de um lead usa o mesmo wizard, preserva o cliente e mantém uma única oportunidade.

Lista e histórico têm paginação de 24 registros no servidor. Busca, filtros e ordenação são feitos no PostgreSQL. O pipeline recebe no máximo 24 cards por estágio/página, sem históricos completos. Desktop oferece arrastar e soltar e seletor de estágio; mobile mostra uma coluna selecionável. Mudanças só são confirmadas após a gravação no servidor. Estágio perdido exige motivo; reabertura preserva auditoria.

Atividades incluem ligação, registro de WhatsApp externo, reunião, visita, observação, follow-up e outro, com responsável do mesmo tenant. Próximo contato e novas solicitações aparecem nas métricas do comercial e no dashboard. A leitura ocorre ao abrir o atendimento no navegador, sem tratar prefetch como leitura.

Todas as métricas são agregadas no banco; ausência de dados produz zero. Conversão = leads fechados / total de leads. Valor ganho e ticket médio usam propostas aceitas. Não há gráficos complexos ou números fictícios.

## Solicitação de orçamento

A cliente autenticada encontra os dados do próprio perfil pré-preenchidos e pode alterá-los. A RPC valida os campos permitidos, a visibilidade do provider e sua organização ativa. Usa identidade da sessão; não aceita outra identidade enviada pelo formulário. Uma chave idempotente protege retries e cliques repetidos.

O pedido reutiliza `supplier_requests`, cria o lead e reutiliza a conversa cliente/provider existente. Clientes conhecidos da organização são reutilizados. Um eventual vínculo definitivo com cadastro externo permanece explícito, com a confirmação e validação de e-mail da Parte 1. Não há notificações externas, contas Auth adicionais ou integração WhatsApp nesta operação.

## Propostas e cálculos

Propostas nascem do lead com cliente/evento preenchidos. Aceitam itens livres e sugestões limitadas do acervo/catálogo, quantidade, valor unitário, desconto por item e geral, validade, descrição, condições, observações e entrada sugerida.

O PostgreSQL usa `numeric` para recalcular subtotal e total. Totais arbitrários do navegador são ignorados; descontos excessivos, valores não finitos e entrada maior que o total são rejeitados. Entrada sugerida é apenas condição comercial.

Estados: draft, sent, viewed, revision_requested, accepted, rejected, expired, cancelled. A expiração é calculada com a data de São Paulo. Propostas antigas do módulo de orçamentos preservam seu fluxo; registros comerciais abertos por links legados seguem para a apresentação comercial correta.

## Versionamento

O envio grava snapshot completo e imutável da versão. Propostas enviadas não aceitam edição direta: uma revisão gera novo rascunho numerado, preservando versões anteriores. Retry da mesma revisão não cria versões adicionais.

A cliente vê somente versões publicadas destinadas explicitamente a sua conta, inclusive durante a preparação de uma revisão. Valores/títulos novos ainda não enviados não são retornados nem usados pela pesquisa do portal. Aceite de versão antiga é recusado. Visualização é registrada no navegador, com ação server-side idempotente.

## Cliente externo e aceite

Cliente externo pode receber a apresentação por canais próprios do profissional, com impressão/salvar PDF do navegador e marcação de envio externo. Resposta externa exige data, observação e registra o usuário responsável e a versão; o histórico distingue registro manual. Não se cria conta obrigatória.

Cliente DecPro pode visualizar, aceitar, pedir alteração com comentário ou recusar com motivo opcional. Aceite grava data, autor e versão; fecha o lead e mostra “Contrato pendente”. Nenhum contrato, pagamento ou lançamento financeiro é criado pelo aceite.

## Segurança e RLS

Todas as tabelas novas têm RLS, leitura por organização ativa e nenhuma permissão direta de escrita para authenticated/anon. RPCs de mutação validam identidade, tenant, relacionamentos e estado. Responsáveis devem pertencer à mesma organização; FKs compostas impedem vínculos com cliente/evento/proposta de outro tenant.

Cliente só lê snapshots destinados explicitamente a ele por RPC estreita. Rascunhos, notas internas e documentos pessoais não são retornados ao portal. Providers mencionados não ganham autorização de editar propostas alheias. Guards nas tabelas legadas impedem que endpoints genéricos alterem propostas ou pedidos comerciais protegidos.

Os limites distribuídos de escrita existentes também cobrem as tabelas novas. Não há service role no fluxo comercial, segredos no navegador, alterações de autenticação administrativa ou logs com dados pessoais.

## Índices

Índices cobrem organização/estágio/ordenação, follow-up, cliente, evento único, chaves idempotentes, histórico paginado, pedidos por lead, propostas por lead/estado/destinatário e versões únicas. Todas as consultas de cards/listas são limitadas; métricas são agregações do banco.

## Validação

`npm.cmd run lint`, `npm.cmd run build`, `npm.cmd test`. No PowerShell desta máquina, o sufixo `.cmd` evita a restrição de execução de scripts; são os mesmos scripts npm solicitados.

Os novos testes usam PostgreSQL local via PGlite, aplicando todas as migrations reais. Cobrem os cenários obrigatórios: cliente externo/conectado, lead manual/evento/marketplace, idempotência, estágios/perda/reabertura, histórico/atividades/responsável, paginação, isolamento/RLS, pedido, draft/envio/visualização, revisão/snapshot, cálculos/descontos, aceite externo/portal, recusa e métricas. Testes de componentes verificam telas reais e estados vazios.

`node scripts/audit-commercial-ui.mjs` audita nove telas reais com fixtures sintéticas em 1440, 1280, 1024, 768, 390 e 360 px, usando Chrome e servidor de produção local em 3100 (ou `AUDIT_ORIGIN`). Fixtures ficam só no processo de auditoria; não substituem páginas reais nem escrevem no Supabase. Também verifica redirects de páginas privadas sem sessão. Após aplicar a migration manualmente, validar o fluxo completo no Supabase remoto.

Nenhuma dependência nova. A Parte 3 não foi iniciada.

Resultado final local: lint aprovado; build aprovado (aviso preexistente de fallback da fonte Google Sans Flex); **158 testes aprovados, zero falhas**. Auditoria visual: **54 combinações** de nove telas nas seis larguras solicitadas, sem overflow horizontal da página. As dez rotas novas verificadas sem sessão redirecionam para `/entrar`. Não houve teste com contas/dados do Supabase remoto.
