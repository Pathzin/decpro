# Fase 3 — Planejamento, CRM avançado e automações

Implementação local sobre as Fases 1 e 2. Última migration remota informada: `202610080005_decpro_trust_availability.sql`. A nova migration **não foi aplicada remotamente**. Nenhum cron foi instalado. Fase 4 não foi iniciada.

## Aplicação manual

1. Validar a migration nova em um projeto de staging com as migrations anteriores aplicadas e uma cópia adequada do schema remoto. Os testes locais usam o PostgreSQL real do PGlite e fixtures das estruturas de Auth/SaaS preexistentes.
2. Executar somente `supabase/migrations/202610100001_decpro_planning.sql` no SQL Editor do Supabase. A transação falha integralmente se o schema esperado não corresponder. Não reaplicar as migrations antigas.
3. Publicar o frontend junto com essa migration. As novas telas e os dashboards dependem das RPCs novas.
4. Abrir um evento existente → Planejamento → Templates para aplicar um checklist ou cronograma opcional. Os eventos anteriores mantêm suas tarefas; os templates automáticos são usados na finalização de novos eventos.
5. Configurar templates privados e regras em `/comercial/followups`. Padrões globais ficam em `/sitedoamor/planejamento`, sob as três barreiras administrativas existentes.
6. Usar “Atualizar regras por tempo e lembretes” para execução manual. Configurar um agendador SQL separadamente se desejar execução periódica; veja abaixo.
7. Validar com contas reais de equipe, cliente vinculada e profissional relacionado. Conferir que outra organização e uma cliente sem vínculo não recebem planejamento nem convidados.

## Estruturas reutilizadas

`events`, `clients`, `event_tasks`, `event_suppliers`, `suppliers`, `provider_profiles`, `provider_categories`, `client_contracts`, `contract_installments`, `contract_payments`, `commercial_leads`, `commercial_activities`, `quotes`, `appointments`, `organization_members`, `client_profiles`, Auth e Storage existentes.

O checklist continua em **event_tasks**. Leads, propostas, contratos e calendário continuam nos recursos anteriores. Comentários são threads curtas por tarefa; a conversa geral continua no chat existente. Nenhuma segunda arquitetura de evento, cliente, CRM ou calendário foi criada.

## Schema adicionado

| Recurso | Campos principais / finalidade |
| --- | --- |
| `event_tasks` — colunas novas | `title`, `task_detail`, `assigned_user_id`, `provider_id`, `contract_id`, `due_days_before`, `priority`, `visibility`, `origin`, `automation_key`, `completed_at`, `completed_by` |
| `commercial_activities` — colunas novas | `task_state`, `due_at`, `automation_key`; tarefas comerciais quando ainda não existe evento |
| `planning_templates` | Organização opcional para global/privado, tipo checklist/cronograma, nome, tipo de evento, itens JSON limitados, ativação e aplicação automática |
| `event_day_schedule` | Evento/organização, atividade, horário, deslocamento de dia, responsável, provider, local, observação, status, compartilhamento, chave de template |
| `event_guest_groups` | Grupos/famílias privados do evento |
| `event_tables` | Nome/número e capacidade da mesa, vinculados ao evento |
| `event_guests` | Nome, contato opcional, grupo, mesa, RSVP, número de acompanhantes, faixa etária opcional, alimentação e observação, chave de repetição da criação |
| `event_task_comments` | Autor, tarefa, comentário curto, data |
| `event_task_attachments` | Tarefa, autor do upload e caminho privado de imagem |
| `planning_history` | Evento, tarefa opcional, ator, ação, origem de sistema e detalhes sem dados de convidados |
| `planning_automation_rules` | Regras globais ou privadas, chave predefinida, ativação e dias |
| `planning_reminders` | Lembretes internos derivados, chave única, vencimento, vínculos, visibilidade e resolução/dispensa |

São **10 tabelas novas**. Todos os vínculos operacionais usam o evento e tenant existentes. Grupos e mesas têm FKs compostas que impedem atribuições entre eventos mesmo dentro da mesma organização.

## Checklist, prazos e templates

Estados preservados/evoluídos: `pendente`, `em_andamento`, `concluido`, `ignorado`. O percentual é `concluídas / tarefas não ignoradas`. Atrasadas são tarefas abertas com prazo anterior à data atual de São Paulo. Equipe, cliente e provider calculam seu progresso sobre as tarefas que podem ver.

Dados legados são preservados, com título derivado da descrição. Editar descrição pelo formulário legado também mantém o título coerente. `/eventos/[id]?tab=checklist` leva ao mesmo checklist em `/eventos/[id]/planejamento?tab=checklist`.

`due_days_before` acompanha mudanças da data do evento para tarefas abertas. Datas manuais não são alteradas. Concluídas e ignoradas mantêm o registro histórico de seu prazo. O novo prazo e as conclusões são auditados.

Templates globais iniciais cobrem casamento, aniversário, debutante e corporativo. A lógica é configurada no banco, não em condições de React. Um template privado automático do mesmo tipo substitui a sugestão global. Serviços por categoria continuam sendo criados pelo Novo Evento, evitando duplicação do checklist da Fase 1. Aplicar novamente um template usa chaves estáveis para não criar itens duplicados; uma categoria que já existe é preservada.

Equipe cria/edita/conclui/ignora tarefas e pode atribuir membro da organização, cliente vinculada ou profissional realmente relacionado. Um responsável externo pode ser informado por nome, sem Auth. Contratos do mesmo evento podem ser vinculados. Usuários arbitrários de outro tenant são recusados no banco.

A ativação de um contrato com categoria/provider claramente relacionados conclui o serviço existente e registra vínculo com contrato e origem de sistema. O refresh de contratos anterior foi estendido na migration nova para respeitar a regra configurável `contract_checklist`; sua lógica financeira foi preservada.

## Timeline e cronograma do dia

Timeline macro: tarefas existentes ordenadas por prazo, com paginação de 24 registros e apresentação vertical no celular. Não há segunda tabela de checklist.

Cronograma operacional: atividades em `event_day_schedule`, ordenadas por dia e horário. `day_offset=0` representa o dia do evento; `1` representa o seguinte, permitindo desmontagem à 01:00 sem colocá-la antes da cerimônia. Templates opcionais: casamento tradicional, cerimônia/recepção e aniversário.

Uma atividade/tarefa `internal` fica com a equipe; `client` permite a cliente do evento; `shared` inclui o provider atribuído e relacionado. Responsáveis externos não precisam de conta. A cliente não recebe o calendário privado da organização: seus próximos compromissos derivam somente do cronograma compartilhado do evento.

## Convidados, RSVP e mesas

Cadastro interno pela equipe ou cliente autorizada. RSVP: `pending`, `confirmed`, `declined`, `maybe`. Telefone, e-mail, faixa etária, alimentação e observações são opcionais. Restrições alimentares aceitam texto livre.

Grupos/famílias organizam a lista e participam da busca no servidor. Mesas usam seletores simples para atribuir/mover convidados. Cada pessoa ocupa `1 + companions` lugares; recusados não ocupam lugares e têm a mesa liberada. Métricas são agregações reais de registros, confirmações, pendências, recusas, acompanhantes e crianças informadas.

As alterações de convidados, grupos e mesas bloqueiam o **evento existente** antes de modificar dados. O guard AFTER usa snapshot fresco para verificar capacidade. Assim, duas transações não conseguem preencher silenciosamente a última vaga. Reduzir capacidade abaixo da ocupação e mover para mesa de outro evento falham. Para remover grupo/mesa vinculados, mover os convidados primeiro.

Convidados não têm API pública nesta fase. Nome, telefone, e-mail e alimentação não aparecem em logs/histórico e não recebem índices. A busca privada é executada no servidor, com paginação e ordem estável. Nenhum RSVP público ou site do casamento foi criado.

## Colaboração, fornecedores e cliente externo

Cliente vê apenas tarefas/atividades com compartilhamento permitido. Provider relacionado vê somente tarefas/cronograma explicitamente atribuídos e compartilhados, sem lista ou métricas de convidados. Mudar status exige ser equipe ou responsável permitido. A autorização é repetida nas RPCs, independentemente do frontend.

Comentários usam a autorização da tarefa. Imagens JPG/PNG/WebP de até 3 MB passam pelo decoder/otimizador existente e são reencodadas para WebP. Bucket privado `decpro-planning`, namespace organização/tarefa/autor/arquivo, URLs assinadas por cinco minutos, sem sobrescrita. Referências persistidas protegem contra remoção direta. PDF e arquivos arbitrários não foram adicionados ao pipeline.

Fornecedores reúne checklist de serviços, fornecedores externos e contratos reais; status de negociação/contratação fica explícito. Não são entregues custos nem observações financeiras internas por essa listagem. Quando existe uma contratação, o placeholder da categoria não se repete.

Cliente externo continua com toda a operação pelo lado da equipe. `decpro_link_external_client` permanece o fluxo confirmado existente para vinculação futura. O acesso deriva do vínculo atual, sem copiar eventos, tarefas, convidados ou histórico.

A cliente do planejamento precisa corresponder à cliente efetiva do evento: vínculo Auth confirmado, ou contrato comercial/existente com organização e `external_client_id` correspondentes quando ainda não existe vínculo. Um simples `event_id` de contrato legado do portal não concede acesso a convidados; um destinatário diferente também não substitui uma cliente já vinculada.

## Follow-ups e lembretes

`/comercial/followups` organiza os próximos contatos de `commercial_leads` por hoje, atrasados e próximos, com links ao atendimento existente e às suas atividades. Proposta aceita sem evento cria “Gerar contrato” em `commercial_activities`; quando passa a ter evento, o fluxo usa a tarefa do evento. Gerar contrato conclui a pendência comercial.

Lembretes internos: compromisso amanhã, proposta próxima do vencimento, contato aguardando follow-up, tarefa com prazo em três dias, parcela vencida e evento em sete dias. A cliente recebe somente os lembretes apropriados dos eventos vinculados. Dispensa é persistida e um job repetido não a desfaz.

Dashboards acrescentam um resumo pequeno: tarefas atrasadas, próximos passos, próximos compromissos e evento; equipe também tem eventos com pendências/follow-ups. Orçamento continua na agregação financeira existente da cliente.

## Regras e execução periódica

| Regra | Execução |
| --- | --- |
| `lead_followup` | INSERT de lead, na mesma transação; define próximo contato se ainda vazio |
| `proposal_expiry` | Proposta enviada/atualizada + refresh por tempo |
| `accepted_contract_task` | Aceite de proposta, com chave de proposta/versão; não duplica tarefa |
| `contract_checklist` | Contrato ativo, na mesma transação; vínculo de categoria real |
| `event_30` | Execução por tempo, confirmação final |
| `event_7` | Execução por tempo, revisão operacional |

Valores globais podem ter override privado. Organização A não modifica override/template da B. Templates/regras globais exigem `decpro_assert_platform_admin()`, incluindo a segunda verificação válida.

`decpro_run_planning_automations(p_org)` é a chamada autenticada da equipe. Usa advisory lock por organização, cria até **24 tarefas automáticas faltantes por execução** e agrega lembretes com uma operação SQL por conjunto, respeitando a quota distribuída existente. Repetir o botão processa o próximo lote sem duplicar os itens já criados. O job considera eventos ainda não concluídos/cancelados e guarda chaves por evento/regra.

`decpro_run_all_planning_automations(p_limit=100,p_after=null)` é entrada **somente para o proprietário SQL**. EXECUTE foi revogado de `public`, `anon`, `authenticated` e `service_role`. Retorna `processed` e `next_after` para paginação das organizações. Não existe endpoint HTTP público, token de cron ou bypass administrativo.

Para produção, configurar manualmente Supabase Cron (ou agendador SQL autorizado equivalente) com uma frequência apropriada, por exemplo a cada hora. O comando executado pelo proprietário SQL pode percorrer os lotes assim:

```sql
do $$
declare cursor_id uuid; batch jsonb;
begin
  loop
    batch := public.decpro_run_all_planning_automations(100, cursor_id);
    cursor_id := nullif(batch->>'next_after','')::uuid;
    exit when cursor_id is null;
  end loop;
end $$;
```

Isso é um **exemplo para configuração manual**, não um cron aplicado. O scheduler deve continuar percorrendo os lotes, e execuções futuras processam as tarefas adicionais além do lote de 24 de cada organização. Monitorar duração e erros na infraestrutura escolhida. Sem scheduler, o botão da equipe é o mecanismo disponível para regras por tempo; automações derivadas de ações continuam transacionais.

Não há integração com WhatsApp API, SMS, push externo, processamento de pagamento ou infraestrutura externa nova.

## RPCs e fronteiras de segurança

Leitura: `decpro_planning_page`, `decpro_planning_summary`, `decpro_planning_options`, `decpro_planning_events_page`, `decpro_planning_dashboard`, `decpro_planning_task_thread`, `decpro_commercial_followups`, `decpro_planning_reminders_page`.

Escrita: `decpro_save_planning_task`, `decpro_set_planning_task_status`, `decpro_comment_planning_task`, `decpro_save_event_schedule`, `decpro_set_event_schedule_status`, `decpro_save_event_guest`, `decpro_move_event_guest`, `decpro_save_event_seating`, `decpro_remove_planning_record`, `decpro_save_planning_template`, `decpro_apply_planning_template`, `decpro_save_planning_rule`, `decpro_complete_commercial_task`, `decpro_dismiss_planning_reminder`, `decpro_take_planning_upload`, `decpro_attach_planning_image`.

Execução: `decpro_run_planning_automations` (equipe), `decpro_run_all_planning_automations` (proprietário SQL). Helpers internos de aplicação, auditoria e automação não possuem EXECUTE pela API. Helpers booleanos de relação/RLS não entregam dados privados.

RLS ativa nas 10 novas tabelas, escrita direta revogada, mutações por RPCs guardadas, `search_path=''`, FKs compostas e quota existente. Raw `event_tasks` mantém suas notas legadas exclusivamente para equipe; cliente/provider recebem DTOs específicos que excluem notas privadas. Histórico interno é somente da equipe; audit não armazena dados de convidados. Storage tem fronteiras restritivas mesmo diante de policies permissivas anteriores.

Não há `service_role` em nenhum fluxo novo do usuário. Sessão, tenant/vínculo e autorização são verificados no servidor/banco. Erros permanecem fail-closed. As três barreiras administrativas e `/admin/*` inexistente foram preservados.

## Índices e performance

Índices por organização/evento/status/prazo, destinatário/provider compartilhado, ordenação do cronograma, família/mesa, threads, auditoria, fila de lembretes e templates por tipo. Índices únicos parciais em chaves de tarefa/template, atividade, guest retry e regra global/privada garantem idempotência. Convidados não possuem índice com dados pessoais.

Listas de planejamento usam 24 registros; lista de eventos usa 12; comentários usam 20. Busca/filtro são SQL. Opções de seleção têm limites e preservam a seleção atual fora do lote. Dashboard usa agregações e listas de três itens. A tela de cada tab consulta o recurso específico, sem carregar convidados, contratos ou histórico completos para todas as páginas.

## Validação local

```powershell
npm run lint
npm run build
npm test
node scripts/audit-availability-concurrency.mjs --bin <diretório dos executáveis PostgreSQL locais>
# Com servidor de produção local em 127.0.0.1:3109:
node scripts/audit-planning-ui.mjs
```

Os testes de planejamento aplicam todas as migrations em banco isolado e cobrem legado, tipo, prazo relativo/manual, contrato, responsáveis, visibilidade, timeline/dia, convidados/famílias/RSVP/alimentação/acompanhantes, capacidade/movimento, cliente externo/vínculo futuro, automações/idempotência/lembretes/follow-up, Storage, cron e RLS.

A prova de concorrência usa dois backends reais em cluster PostgreSQL temporário, incluindo as cinco provas anteriores de disponibilidade e três novas de mesas. O cluster é encerrado ao final.

Auditoria visual usa componentes React reais com dados sintéticos, Chrome e as fontes/estilos da aplicação. Verifica 1440, 1280, 1024, 768, 390 e 360 px, inclusive formulários expandidos e papéis de cliente/provider. Não lê segredos nem escreve no Supabase. Screenshots e relatório ficam no diretório temporário informado pelo script.

Resultados locais em 10/10/2026: **294 testes aprovados**, incluindo todos os anteriores; **8 provas concorrentes aprovadas** em backends PostgreSQL independentes; **108 combinações visuais aprovadas**, zero overflow horizontal nas seis larguras; seis rotas privadas verificadas sem sessão. Lint e build aprovados. O build mantém o aviso preexistente do Next/Turbopack sobre os valores de fallback da Google Sans Flex; a fonte solicitada é preservada.

O teste de propriedade inclui um contrato legado do portal apontando para evento de outra cliente: esse vínculo isolado não libera planejamento nem convidados.
