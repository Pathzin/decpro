# Fase 2 — Confiança e disponibilidade

## Aplicação

Esta etapa parte da Fase 1 aplicada até `202610080004_decpro_contract_receipts.sql`. Execute manualmente **somente** `supabase/migrations/202610080005_decpro_trust_availability.sql`, depois das migrations anteriores, junto da publicação deste frontend. O trabalho local não aplica SQL no Supabase remoto. A migration usa uma transação, não remove dados e não modifica os arquivos das migrations já aplicadas.

Antes de publicar, valide em uma cópia de homologação do projeto. O novo frontend depende dos novos RPCs; aplicar apenas o frontend produz erro controlado, nunca autorização alternativa. As extensões das funções existentes verificam o corpo esperado e abortam a transação caso o SQL remoto tenha divergido. Não reaplique migrations antigas para corrigir uma divergência.

## Estruturas reutilizadas

`provider_profiles`, categorias, regiões atendidas, portfólio, parcerias, favoritos, `client_profiles`, clientes externos, organizações e membros, eventos, calendário, contratos, parcelas, pagamentos, histórico contratual, financeiro, conversas, mensagens, solicitações, leads e propostas continuam sendo as fontes de dados. A agenda diária calcula ocupação nessas estruturas; não cria uma segunda tabela de reservas. Valores pagos continuam sendo registros externos da Fase 1.

Usamos os guards de identidade, organização ativa e administração com segunda verificação, o limite de escrita compartilhado, o decoder de imagens e os componentes/estilos existentes. Agenda e reputação ficam em Perfil Público/Perfil Profissional e Calendário. A administração ganha `/sitedoamor/verificacoes` e `/sitedoamor/avaliacoes` dentro do painel protegido.

## Tabelas novas

| Tabela | Uso e acesso direto |
| --- | --- |
| `provider_day_blocks` | Bloqueio de dia inteiro, único por profissional/data; somente responsáveis pelo perfil leem motivos/notas. |
| `provider_reviews` | Uma avaliação por contrato, subnotas opcionais, resposta e estado de moderação; registros completos acessíveis somente à autora, responsável e admin verificado. |
| `provider_review_reports` | Denúncia de avaliação ou resposta; denunciante e admin verificado leem o registro. |
| `provider_verification_requests` | Solicitação, identidade registrada no envio, documento privado, decisão e responsável; dono e admin verificado. |
| `provider_trust_audit` | Auditoria sem edição por usuários; leitura pelo responsável do perfil ou admin verificado. |

Todas usam RLS, não concedem INSERT/UPDATE/DELETE a usuários e têm o trigger de quota existente. Escritas passam por RPCs com autorização específica, executadas usando a sessão autenticada. Helpers internos não têm EXECUTE concedido a `authenticated`/`anon`.

## Colunas adicionadas às estruturas existentes

| Tabela | Colunas |
| --- | --- |
| `provider_profiles` | `schedule_enabled` (inicialmente falso), `daily_capacity` (1, configurável de 1 a 100), `minimum_notice_days` (0 a 365), `off_weekdays` (0 domingo a 6 sábado). |
| `client_contracts` | `service_date`, `service_completed_at`, para serviços que não possuem evento vinculado. |

Contratos do portal sem evento recebem uma fotografia da data principal da cliente existente, quando disponível. Novos contratos do portal capturam essa data na criação. Alterar posteriormente o perfil da cliente não desloca uma contratação. Em contratos com evento, a data do evento é sempre a fonte oficial. Datas de vencimento ou quitação não são datas de realização.

## Avaliações e elegibilidade

A cliente DecPro precisa ser a `client_id` do contrato, com profissional vinculado. Estados contratuais permitidos: `confirmed`, `completed` e `breached`. Contratos cancelados ou propostos não qualificam. Além disso:

- Evento vinculado: precisa estar `concluido`, sem rascunho e com data até o dia atual em `America/Sao_Paulo`.
- Serviço sem evento: precisa ter data até hoje e realização registrada pelo responsável no contrato, através de `decpro_complete_contract_service`. Essa operação é auditada, idempotente e não altera o saldo/status financeiro.
- Contrato externo `existing`: exige também um pagamento confirmado, além do evento realizado, para comprovar a relação transacional.

Não basta quitar o contrato. Não basta ter um lead, proposta, conversa ou passar a data prevista. O responsável registra o que foi realizado; a cliente não pode marcar a realização. Essa comprovação deriva dos registros operacionais do DecPro, não de uma certificação independente da execução física.

A RPC recebe apenas contrato, nota, comentário e subnotas. Deriva profissional/autora do contrato e bloqueia autoavaliação pelo dono ou membro da organização, contrato alheio, relação ausente, avaliação precoce e duplicidade. A constraint UNIQUE em `contract_id` impede duas avaliações inclusive sob concorrência. Nota geral 1–5 obrigatória; atendimento, qualidade, pontualidade e custo-benefício são opcionais. Comentário até 2.000 caracteres. Uma avaliação por contrato é imutável nesta etapa; `edited_at` está reservado, sem fluxo de edição aberto.

O selo de avaliação verificada é calculado a cada leitura com a relação ainda válida. O DTO público é restrito: não entrega UUID de autora/contrato, nome privado, CPF, telefone, e-mail, endereço, valores ou detalhes do evento. A identificação pública é “Cliente DecPro”. O formulário orienta a não publicar dados pessoais no texto; conteúdo digitado voluntariamente pode ser denunciado por dados pessoais. Não há inspeção automática de texto nesta fase.

O profissional responde apenas avaliações próprias, sem editar nota/comentário nem apagar a avaliação. Clientes/profissionais podem denunciar avaliação ou resposta por conteúdo ofensivo, informação falsa, dados pessoais, spam ou outro. Uma denúncia coloca a avaliação em `reported`, temporariamente fora da exposição/média até análise. Admin pode manter, ocultar ou remover, com justificativa e auditoria de ator/data. Remoção é lógica: não apaga o texto/histórico. A moderação da resposta oculta apenas a resposta, restaurando a avaliação quando cabível. Uma resposta ocultada não pode ser republicada pelo responsável.

## Reputação e indicadores

Somente avaliações `active` com relação válida entram na média, quantidade e distribuição de 1 a 5. Zero avaliações produz média nula e “Ainda não possui avaliações”; não são exibidas estrelas inventadas.

O ranking usa `(soma das notas + 20) / (quantidade + 5)`: prior de cinco avaliações com nota 4. Uma nota 5 isolada dá 4,17; cinquenta avaliações com média 4,9 dão 4,82. A nota pública continua sendo a média observada, sem esse ajuste.

Trabalhos concluídos são eventos `concluido` passados e não rascunhos da organização ou de contratos válidos do profissional, deduplicados por evento, mais serviços sem evento explicitamente realizados no contrato. A UI chama esse total de “trabalhos concluídos” para incluir os serviços sem afirmar que são todos eventos distintos. O responsável não envia esse número. Anos de experiência do cadastro são apresentados como declarados.

Taxa de resposta usa uma observação por conversa: primeiro contato real da cliente, incluindo solicitação comercial vinculada mesmo sem mensagem, até a primeira mensagem posterior de um responsável real pelo profissional. Mensagens da cliente não contam como resposta. O modelo atual não registra mensagens automáticas de sistema como remetentes profissionais. Contatos sem resposta entram no denominador. A taxa só aparece com pelo menos cinco conversas iniciadas; tempo médio somente com pelo menos cinco conversas respondidas. A UI mostra **tempo médio**, sem promessa de um prazo máximo. São métricas históricas da primeira troca, não SLA nem contagem de todas as mensagens.

## Verificação

O profissional solicita análise; não envia aprovação ou badges. Uma única solicitação pendente por perfil. Estados: `unverified`, `pending`, `verified`, `rejected`. Admin autenticado, em `platform_admins` e com segunda verificação válida analisa, aprova/rejeita ou solicita nova documentação (`unverified`), com justificativa e auditoria. A aprovação exige confirmação explícita da análise do perfil. Documento verificado exige documento enviado e checkbox de análise; não é inferido só do upload.

A identidade registrada contém nome profissional, empresa, dono, organização e telefone. Alterar esses dados invalida o selo até nova análise. E-mail confirmado vem do Supabase Auth do dono individual; telefone exige confirmação no Auth e correspondência com o telefone do perfil. Perfis de organização sem uma identidade individual comprovada não ganham esses badges por aproximação.

Documentação opcional no bucket **privado** `decpro-verification`. Frontend aceita imagens JPG/PNG/WebP até 3 MB; o decoder existente valida conteúdo/MIME, limita pixels, reprocessa em WebP e remove metadados. Apenas imagens otimizadas são armazenadas; nenhum PDF nesta versão. Storage limita 3 MB e MIME WebP, sem sobrescrita. Caminhos contêm UUID do perfil/arquivo, validados no banco. Leitura somente pelo dono ou admin com desafio administrativo válido, URLs assinadas por 300 segundos. Documento referenciado não pode ser apagado pelo dono; upload não vinculado pode ser limpo. Não são enviados paths/documentos privados nos DTOs de marketplace.

## Disponibilidade, capacidade e concorrência

Uma data é calculada como `available`, `unavailable` ou `unknown`. Sem data ou agenda habilitada, a ausência de eventos não prova disponibilidade. Configuração desabilitada continua informando indisponibilidade quando há uma restrição comprovada. Contrato ativo sem evento e sem data de serviço mantém disponibilidade desconhecida em outros dias até resolver essa lacuna.

Fontes de ocupação:

- Eventos da organização do perfil, finalizados (sem rascunho), nos estados `confirmado`, `em_producao`, `concluido`.
- Contratos `portal`/`commercial` `confirmed`, `completed`, `breached`, pela data do evento não cancelado ou pela data de serviço sem evento. Um contrato financeiramente quitado continua reservando a realização.
- Bloqueio manual de dia inteiro; dias da semana não atendidos; antecedência mínima; datas passadas não são oferecidas como livres.

Eventos/contratos da mesma realização são deduplicados por `event_id`. Contratos sem evento contam individualmente. Leads, propostas, rascunhos, contratos propostos/cancelados e compromissos genéricos não consomem vagas. O calendário de compromissos existente continua funcionando, mas só um bloqueio explícito representa indisponibilidade pessoal. Contratos externos de despesas não ocupam o fornecedor citado: uma organização não pode reservar a agenda de outra apenas mencionando um fornecedor. Contratos históricos sem profissional, mas da organização com perfil, são atribuídos à capacidade desse perfil.

Capacidade default 1 por dia, ajustável por perfil entre 1 e 100, independente de categoria. Um bloqueio manual bloqueia o dia inteiro e não pode ser inserido sobre uma contratação existente. Reduzir capacidade ou definir folga conflitante com reservas existentes é recusado. Antecedência mínima limita novas confirmações, sem reescrever reservas antigas. Motivos e notas são privados.

Triggers BEFORE adquirem a trava da linha do profissional; triggers AFTER calculam a ocupação já incluindo a alteração candidata. Autorizações são verificadas antes de consultas/travas privilegiadas de identidades externas, pois BEFORE executa antes do RLS WITH CHECK. Os helpers de contagem são VOLATILE para usar uma visão atualizada após esperar uma transação concorrente em READ COMMITTED. Configuração, bloqueio, confirmação e cancelamento usam a mesma trava. Ultrapassar capacidade ou confirmar uma data bloqueada falha na transação, sem gravar parcialmente contrato, parcelas ou financeiro. A UI traduz o erro para um aviso de conflito.

Conflitos históricos não são apagados na aplicação da migration. Continuam indisponíveis; mudanças novas que consomem/movem uma vaga são verificadas. Não são criados slots por hora nesta fase.

## Ranking e integração

Motor SQL comum às recomendações do Novo Evento e ao marketplace. Ordem recomendada determinística: região local versus atendida; disponível, desconhecida, indisponível; compatibilidade de preço; parceria no evento de outro profissional; reputação ajustada; completude; nome e UUID para desempate estável. Completude considera avatar, capa, descrição de pelo menos 100 caracteres, horário e preço informado. Não usa IA nem pagamento ao DecPro.

Parceiros não são repartidos numa seção que ultrapasse a ordem do banco; indisponíveis ficam rotulados e não podem ser escolhidos pelo botão da recomendação. Região precede disponibilidade conforme os critérios publicados; parceria nunca precede disponibilidade. É possível pesquisar por preço/nome/novidade sem prometer recomendação personalizada.

Marketplace usa automaticamente `client_profiles.event_date`; data da pesquisa pode ser trocada sem alterar o cadastro principal. “Disponíveis na minha data” vem ligado quando há data e pode ser desligado para incluir desconhecidos/indisponíveis. “Respeitar meu orçamento” mantém o saldo de orçamento existente. Novo Evento envia categoria, cidade/UF, data e orçamento; o orçamento é critério de ordenação para profissionais, não uma exclusão obrigatória. Perfil mantém portfólio, sobre, serviços, regiões, horários, parceiros, conversa e orçamento.

Filtragem/ordenação/agregação/paginação são no PostgreSQL. Marketplace e avaliações: 12 por página; administração: 24; calendário derivado: 31 dias por página, intervalo máximo de 366 dias. Sem carregar o diretório completo no React. Para volume elevado, medir planos de execução em homologação: a classificação avalia métricas dos candidatos regionais antes de paginar, sem cache/materialização nesta etapa.

## Funções e RPCs

RPCs novos disponíveis a `authenticated`, com guards internos:

- Agenda: `decpro_save_provider_schedule`, `decpro_set_provider_block`, `decpro_provider_schedule_page`, `decpro_set_contract_service_date`, `decpro_complete_contract_service`.
- Avaliações: `decpro_save_provider_review`, `decpro_reply_provider_review`, `decpro_report_provider_review`, `decpro_review_eligibility`, `decpro_provider_reviews_page`.
- Confiança/descoberta: `decpro_provider_trust`, `decpro_discover_trusted_providers`, `decpro_event_trusted_recommendations`.
- Verificação/documentos: `decpro_verification_asset_access`, `decpro_request_provider_verification`.
- Admin, exigindo `decpro_assert_platform_admin`: `decpro_admin_review_verification`, `decpro_admin_moderate_review`, `decpro_admin_trust_page`.

Helpers internos sem API EXECUTE pública: `decpro_provider_identity_snapshot`, `decpro_review_relation`, `decpro_review_valid`, `decpro_provider_occupied`, `decpro_provider_availability_internal`, `decpro_assert_provider_capacity`, `decpro_availability_lock`, `decpro_availability_check`, `decpro_rank_providers`, `decpro_provider_trust_internal`.

`decpro_create_managed_contract` existente recebe somente a extensão para data de serviço, preservando assinatura, versão aceita da proposta, financeiro e autorização. Os demais RPCs antigos permanecem e recebem a proteção de agenda através dos triggers nas tabelas existentes. As actions não usam `service_role`; toda operação normal usa a sessão Supabase. As novas ações administrativas exigem o guard server-side e a mesma segunda verificação também no banco.

## Índices

UNIQUE por bloqueio profissional/data, avaliação/contrato, denúncia/avaliação/autora/alvo e solicitação pendente/profissional. Índices adicionais: `trust_verification_queue`, `trust_verification_provider`, `trust_audit_provider`, `trust_review_page`, `trust_report_queue`, `trust_contract_date`, `trust_contract_event`, `trust_event_date`, `trust_provider_region`. Cobrem filas, páginas, vínculo profissional/data/evento e candidatos regionais. Regiões, mensagens, contratos, organizações e demais recursos reaproveitam os índices anteriores.

## Validação e operação

Testes automatizados usam fixtures locais isoladas, aplicando todas as migrations em PGlite. Cobrem elegibilidade real versus quitação, contratação/cliente alheio, self-review, duplicidade, médias e distribuição, resposta/moderação, documentos privados, segunda verificação administrativa, RLS, isolamento, configuração/bloqueios/capacidade, filtros, região/ranking/parceiros, datas de serviço e paginação. Fixtures de UI renderizam os componentes reais com identidades sintéticas; não enviam dados para produção.

`scripts/audit-availability-concurrency.mjs` cria e encerra um cluster PostgreSQL temporário local com sessões independentes. Exercita cinco conflitos concorrentes reais: duas confirmações de eventos; contrato versus bloqueio; bloqueio versus evento; bloqueio versus ativação de contrato; duas ativações de contratos. Cada disputa verifica espera na trava, uma confirmação e recusa da outra alteração, sem sobrecapacidade.

`scripts/audit-trust-ui.mjs` usa CSS/fontes do build e componentes reais com fixtures, em Chrome, em 1440, 1280, 1024, 768, 390 e 360. Inclui descoberta, perfil, formulário de avaliação, configurações abertas/fechadas, calendário, verificações, moderação, data de contrato, serviço realizado e recomendações. As rotas reais sem sessão são checadas por HTTP. Esta auditoria cobre layout e proteção sem sessão; não substitui um aceite manual com usuários reais após aplicar a migration em homologação.

Validação local: **234 testes aprovados**, incluindo 32 testes de banco da Fase 2 e 12 de UI; **cinco disputas PostgreSQL aprovadas**; lint sem erros e build aprovado. A auditoria visual passou **66 combinações** nas seis larguras, sem overflow horizontal, e sete rotas reais sem sessão redirecionaram para login. Após os últimos ajustes de navegação e acentuação, os 12 testes de UI foram conferidos novamente. O build emite o aviso existente de fallback da fonte Google Sans Flex, sem falhar a compilação. Nenhuma funcionalidade da Fase 3 foi adicionada.
