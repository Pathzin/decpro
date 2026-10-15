# Fase 1 — Parte 3: contratos e recebimentos

## Aplicação manual

Executar **`supabase/migrations/202610080004_decpro_contract_receipts.sql`** depois das migrations `202610080002_decpro_event_intake.sql` e `202610080003_decpro_commercial.sql`, já aplicadas no projeto. A migration nova foi validada em PostgreSQL local via PGlite; **não foi executada no Supabase remoto**. Publicar frontend e migration em conjunto: as telas passam a consumir as RPCs novas.

Nenhuma tabela nova, nenhum gateway e nenhuma dependência nova. As migrations anteriores permanecem intactas. A migration usa uma transação, amplia constraints compatíveis e substitui um índice parcial para permitir os novos vínculos, sem remover registros, contratos, históricos ou pagamentos.

## Estruturas reutilizadas e colunas

| Estrutura existente | Evolução |
| --- | --- |
| `client_contracts` | `title`, `start_date`, `terms`, `payment_model`, `assigned_to`, `commercial_lead_id`, `quote_id`, `quote_version_id`, `accepted_total`, `creation_key`, `category_id`, `due_days_before`, `signed_path`, `cancelled_at`, `cancellation_reason`, `cancellation_note` |
| `contract_installments` | `sequence`, `description`, `is_deposit`, `due_days_before`, `cancelled_at` |
| `contract_payments` | `method`, `notes`, `receipt_path`, `origin`, `operation_key` |
| `contract_history` | `description`, `details` |
| `transactions` | `source_payment_id`, `source_installment_id`, além de `source_contract_id` já existente |

Clientes, eventos, fornecedores, perfis públicos, propostas, snapshots, atividades comerciais, calendário, Auth e Storage existentes são reutilizados. `source_kind = commercial` identifica o contrato gerenciado nesta etapa; `quote_id` distingue origem por proposta de origem manual. `portal` e `existing` continuam com seus papéis anteriores.

Estados compatíveis: `proposed` = rascunho, `confirmed` = ativo, `completed` = concluído, `cancelled` = cancelado e `breached` = inadimplente. `reported` continua significando pagamento aguardando confirmação.

## Proposta aceita e contrato manual

Na proposta aceita, **Gerar contrato** abre `/contratos/novo?proposta=UUID`. O banco valida o aceite e lê o snapshot de `accepted_version`, mantendo `quote_id`, `quote_version_id` e `accepted_total`. O total recebido do navegador não substitui o total aceito. Índice único e lock por proposta impedem criação duplicada, inclusive com chaves de requisição diferentes.

`/contratos/novo` também cria contrato manual para um cliente externo já cadastrado, sem lead, proposta, conta Auth da cliente ou evento obrigatório. O seletor usa a pesquisa existente; há um link para cadastrar clientes em `/clientes`, em outra aba. O contrato pode começar como rascunho ou ser explicitamente ativado ao salvar. Uma futura vinculação à conta DecPro, pelo fluxo existente com confirmação e e-mail correspondente, concede acesso aos contratos manuais sem trocar seus IDs.

`/contratos` lista e filtra contratos da organização, com paginação de 24 registros e filtro por evento. `/contratos/[id]` apresenta o acordo, condições, recebimentos, parcelas, histórico e gerenciamento. As rotas existentes de contratos no portal e nas conversas reutilizam o mesmo detalhe.

## Entrada, parcelas e prazos

Entrada fixa ou percentual calculada em PostgreSQL. Cinco modelos usam as mesmas estruturas:

- `single`: pagamento único;
- `deposit_balance`: entrada e saldo final;
- `deposit_installments`: entrada e parcelas do saldo;
- `installments`: parcelamento integral;
- `flexible`: pagamentos livres e parciais, entrada opcional e saldo final virtual.

Até 36 parcelas por plano; valores devem fechar o total, respeitar o vencimento final e ser finitos e positivos. A distribuição igual na interface é uma prévia; o banco recalcula e valida. Pagamentos confirmados amortizam os vencimentos mais antigos, podendo atravessar várias parcelas. Saldo, valor pago, vencimento, status e data de quitação das parcelas são derivados dos registros confirmados, sem colunas de saldo manipuláveis pelo navegador.

Datas fixas permanecem fixas. Somente prazos explicitamente configurados como dias antes do evento acompanham alterações da data do evento. Alterações manuais de prazo exigem justificativa e entram no histórico. Parcelas quitadas não são reagendadas. Os estados calculados são pendente, parcial, pago, vencido e cancelado.

## Pagamentos externos e confirmação

A cliente vinculada informa valor, data, meio e observação em `/cliente/gastos/[id]`. O registro fica `reported`, sem alterar pago, saldo confirmado ou receita recebida. Somente o profissional autorizado confirma ou rejeita. O RPC rejeita auto confirmação, troca de identidade e operações de outra empresa. Confirmar novamente o mesmo pagamento é idempotente.

Para cliente externo, o profissional registra diretamente um recebimento confirmado, com responsável, data, meio, observação e origem manual. Chaves de operação impedem repetição do envio. Contrato e pagamento são bloqueados durante operações críticas; soma de confirmados e pendentes reservados impede excessos. Recusa libera a reserva sem lançar receita. As opções PIX externo, transferência, dinheiro, cartão externo, boleto externo e outro são apenas informações sobre pagamentos ocorridos fora do DecPro.

## Financeiro, orçamento e operação

Os contratos novos geram previsões nas **mesmas `transactions`** do financeiro. Cada recebimento confirmado gera um único lançamento de receita, com sua data real. As previsões são atualizadas pelo saldo das parcelas; previsões substituídas ou canceladas são preservadas como canceladas. Valores confirmados não são apagados nem duplicados. Despesas de contratos externos anteriores continuam despesas e sua quitação não reduz o custo integral contratado no orçamento do evento.

O orçamento da cliente permanece `orçamento total − valores contratados`; pagar parcialmente ou quitar não reduz o custo comprometido. Pago e saldo a pagar são indicadores separados. Resumos do financeiro e dashboard mostram recebido no mês, saldo a receber, vencido, próximo prazo e pagamentos para conferir, calculados no banco.

A ativação de contrato com evento e categoria persiste a conclusão do serviço no checklist. O perfil próprio pode ser vinculado via fornecedor privado do evento; fornecedores externos continuam privados. O estágio comercial passa a fechado; o status operacional do evento não é alterado. O calendário existente continua exibindo eventos finalizados, conforme seus filtros. O evento tem link para seus contratos.

Conclusão ocorre no banco quando o contrato ativo é integralmente pago. Cancelamento exige data e motivo, mantém histórico e recebimentos e cancela previsões abertas. Não calcula multa, reembolso ou devolução. Inadimplência pode ser registrada pelo profissional; vencimentos atrasados e valores em atraso são calculados independentemente desse registro.

## Anexos e segurança

Anexos reutilizam `decpro-assets`, privado, com o decoder existente: JPG/PNG/WebP de até 3 MB, limite de pixels, remoção de metadados e variantes WebP. O profissional pode anexar imagem de contrato assinado externamente ou comprovante. PDF e assinatura eletrônica não foram adicionados.

As imagens são acessíveis por URL assinada curta somente a quem possui acesso explícito ao contrato. A policy de leitura inclui a cliente vinculada apenas para caminhos efetivamente anexados; gravação e exclusão continuam limitadas ao namespace da organização ativa. O pipeline existente não permite upload de clientes; por isso a cliente informa os dados e o profissional pode anexar a imagem do comprovante recebido por seus canais. Nenhum novo bucket ou upload público.

Server Actions resolvem sessão válida e os RPCs revalidam organização/profissional ou destinatária. As quatro tabelas de contratos continuam com SELECT protegido por RLS e sem DML direto para `authenticated`. Policies restritivas impedem leitura cruzada mesmo com policies permissivas anteriores. Funções internas têm EXECUTE revogado; RPCs públicas usam `search_path=''` e autorização explícita. Nenhum service role em operações normais; nenhum dado sensível ou token em logs. Quotas distribuídas anteriores continuam vigentes.

## RPCs e funções

Novas RPCs: `decpro_create_managed_contract`, `decpro_save_contract_plan`, `decpro_record_contract_payment`, `decpro_contract_transition`, `decpro_change_contract_due`, `decpro_managed_contract_page`, `decpro_contract_installments_page`, `decpro_receivables_summary`, `decpro_attach_contract_image`, `decpro_contract_manager`, `decpro_contract_asset_read`.

Evoluções compatíveis: `decpro_contract_member`, `decpro_contract_balance`, `decpro_next_contract_due`, `decpro_contract_info`, `decpro_contract_page`, `decpro_client_summary`, `decpro_report_payment`, `decpro_accept_contract`, `decpro_confirm_contract_payment`, `decpro_add_installment`, `decpro_upcoming_client_payments`, `decpro_link_external_client`, `decpro_event_intake_summary` e ajuste de inferência do índice em `decpro_existing_contract_finance`.

Helpers internos: `decpro_contract_schedule`, `decpro_contract_audit`, `decpro_receipt_guard`, `decpro_refresh_contract`, `decpro_receipt_refresh_trigger`, `decpro_contract_event_date`.

## Índices

Unicidade de contrato por proposta, contrato por chave/organização e pagamento por chave/contrato; índices de contratos por organização/status/data e organização/evento/categoria. No financeiro, vínculos únicos por pagamento e parcela; o índice anterior de par agregado por contrato/status agora se aplica apenas aos registros sem esses vínculos. Índices existentes de pagamentos, parcelas, clientes e histórico continuam reutilizados.

## Validação

Testes novos em `tests/contract-receipts.test.mjs` exercitam as migrations reais em PostgreSQL local: aceite, idempotência, clientes externos/DecPro, modelos, confirmação/recusa, saldo, atrasos, quitação, cancelamento, financeiro, checklist, fornecedores, orçamento, futuras vinculações, RLS e Storage.

`tests/contract-ui.test.mjs` renderiza os componentes reais com dados sintéticos e verifica ações e estados por público. `scripts/audit-contract-ui.mjs` renderiza fixtures locais, usa o CSS/fontes do build e mede 1440, 1280, 1024, 768, 390 e 360 px, incluindo formulários expandidos. Também verifica redirects de rotas privadas sem sessão. Não realiza alterações remotas.

Comandos: `npm run lint`, `npm run build`, `npm test`. No PowerShell deste ambiente, os equivalentes `npm.cmd` são utilizados. O build mantém o aviso pré-existente de ausência de métricas de fallback para Google Sans Flex.

Resultado local: lint aprovado, build aprovado e **190 testes aprovados**, sem falhas ou testes ignorados. Auditoria visual: **54 combinações**, nas seis larguras solicitadas, sem overflow horizontal; cinco rotas privadas sem sessão retornaram 307 para o login. As telas foram renderizadas com fixtures sintéticas, incluindo os formulários expandidos.

A aplicação manual da migration e a validação com contas reais em staging permanecem etapas de implantação. PGlite executa instruções localmente; seus testes de idempotência não simulam contenção entre múltiplos backends remotos.
