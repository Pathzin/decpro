# Fase 1 — Comercial e novo evento

## Aplicação manual

Execute `supabase/migrations/202610080002_decpro_event_intake.sql` no SQL Editor do Supabase, depois das migrations anteriores (incluindo segurança e `202610080001_decpro_platform_admin_flag.sql`). A migration não foi aplicada ao projeto remoto por esta tarefa. Publique o frontend junto com a atualização de schema.

A migration foi executada em PostgreSQL local via PGlite, com todas as migrations do repositório e novamente para verificar reaplicação. Ela não remove registros nem modifica migrations anteriores. Relaxa campos obrigatórios somente onde rascunhos e contratos externos precisam permitir ausência; constraints condicionais mantêm os requisitos dos registros finalizados e dos contratos do portal.

## Estruturas reutilizadas

`clients`, `events`, `suppliers`, `event_suppliers`, `provider_profiles`, `provider_categories`, `provider_service_areas`, `provider_partnerships`, `event_tasks`, `event_colors`, `client_contracts`, `contract_payments`, `contract_history` e `transactions`. A sessão, organização ativa, RLS e autorização existentes continuam sendo verificadas no servidor.

## Alterações de schema

| Estrutura | Colunas novas |
| --- | --- |
| clients | whatsapp, city, state, address, is_draft, linked_user_id |
| events | is_draft, end_time, city, state, client_source, commercial_stage, intake_data, intake_key |
| suppliers | provider_id, company_name |
| event_tasks | category_id, service_state |
| client_contracts | organization_id, external_client_id, supplier_id, source_kind, notes |
| transactions | source_contract_id |

A única tabela nova é `event_intake_options`, catálogo de tipos de evento, origens e estágios comerciais. Esses valores e as categorias de providers são consultados no banco. O status operacional existente permanece separado do estágio comercial.

## Fluxo

`/eventos/novo` oferece Cliente → Evento → Estrutura → Fornecedores → Contratos existentes → Revisão. O botão aparece no dashboard e na lista de eventos. Rascunhos aceitam campos vazios, ficam na lista e são retomados pela mesma identidade. Salvamentos e finalização são transacionais; o identificador do atendimento evita duplicação em retries.

Clientes externos não exigem conta Auth. O vínculo opcional exige confirmação da organização e correspondência com o e-mail de uma conta existente do tipo cliente. `/clientes/[id]/vincular` permite confirmar posteriormente sem recriar cliente, evento ou contratos. CPF é opcional, validado e normalizado no servidor/banco; pesquisas e recomendações não o retornam. Dados do wizard não são gravados em localStorage ou logs.

O levantamento usa componentes genéricos para todas as categorias do banco. Um fornecedor externo é registrado apenas na organização, sem criar perfil público. A finalização grava checklist por categoria, paleta, fornecedores e registros dos contratos já firmados. Rascunhos não aparecem como eventos na agenda nem nos indicadores de eventos ativos.

Contratos existentes reutilizam as tabelas financeiras: valores já pagos e saldo pendente alimentam `transactions`, com proteção contra edição direta dessas linhas derivadas. O orçamento restante é calculado no banco a partir dos contratos confirmados. Não são emitidas cobranças. Anexos contratuais foram omitidos porque o upload atual permite imagens e não oferece um fluxo de documentos adequado para essa finalidade.

`/eventos/[id]/recomendacoes` também permite encontrar profissionais para itens pendentes do checklist.

## Recomendações, segurança e índices

A RPC de recomendações verifica organização ativa e retorna no máximo 12 providers por página: parceiros reais primeiro, providers locais depois e profissionais que atendem a região em seguida. Preço inicial compatível com orçamento é fator secundário. Perfis inativos ou não visíveis são excluídos. Não há disponibilidade de calendário simulada.

As tabelas existentes conservam suas políticas de organização. Contratos externos recebem uma política de leitura do tenant e uma fronteira restritiva; fornecedores públicos mencionados no contrato não recebem acesso administrativo ao registro externo. Vínculos e gravações exigem autorização no servidor/banco, com FKs compostas de organização para cliente, evento e fornecedor. O novo catálogo tem somente SELECT autenticado. Triggers protegem CPF, identidade de contratos, pagamentos registrados e financeiro derivado.

Índices novos cobrem vínculo de clientes, rascunhos, identidade idempotente de atendimento, categoria do checklist, contratos por evento e transações por contrato/status. Recomendações reutilizam os índices existentes dos providers, parcerias e regiões atendidas.

## Validação

Os testes executam PostgreSQL com migrations reais e verificam clientes externos/conectados, drafts, criação atômica, categorias futuras, checklist, isolamento, CPF, fornecedores privados, contratos existentes, financeiro, orçamento, ranking e paginação. Testes de componentes renderizam as seis etapas reais e verificam validação de entrada.

`node scripts/audit-event-wizard-ui.mjs` verifica as seis etapas em 1440, 1280, 1024, 768, 390 e 360 px com Chrome. Use uma instância de produção local em 3100 ou configure `AUDIT_ORIGIN`. As fixtures ficam exclusivamente no processo local de auditoria, sem autenticação ou escrita no Supabase.

As verificações locais não substituem o teste de implantação após a aplicação manual da migration no Supabase.
