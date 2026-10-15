# Portal da cliente e marketplace DecPro

## Aplicação das migrations

Esta etapa acrescenta duas migrations, sem editar as anteriores ou apagar dados:

1. `supabase/migrations/202610070007_decpro_marketplace.sql`
2. `supabase/migrations/202610070008_decpro_provider_management.sql`

Execute nessa ordem no Supabase, depois das migrations anteriores do projeto, incluindo `202610070006_decpro_admin_console.sql`. Cada arquivo é transacional. Não execute novamente uma migration já aplicada. O frontend depende dessas estruturas para consultar o tipo persistido da conta; publique frontend e migrations na mesma entrega.

A migration 008 cria o bucket privado `decpro-providers` e suas policies. A 007 adiciona `messages` à publicação `supabase_realtime` quando ela existe. Confirme no ambiente Supabase que Realtime está habilitado e que essa tabela pertence à publicação. Testes locais de PostgreSQL não substituem uma verificação de WebSocket entre duas sessões reais.

Não há novas dependências nem novas variáveis de ambiente. São usados Supabase SSR, Supabase JS, Sharp e as variáveis já existentes. Nenhum código novo do portal ou marketplace usa `service_role`.

## Áreas, identidade e rotas

- `/cadastro`: escolha entre decoradora e cliente, apenas antes do cadastro.
- `/cadastro/decoradora`: mantém o cadastro independente, organização pending, planos, WhatsApp, pagamento manual e liberação administrativa existentes.
- `/cadastro/cliente`: conta independente com nome, e-mail, senha, telefone, cidade, UF e orçamento obrigatório. Data, tipo do evento e convidados são opcionais. Orçamento é normalizado em `client_profiles`, nunca colocado em metadata de autenticação. Há retomada de perfil incompleto após login.
- `/cliente`: início leve, orçamento, próximos vencimentos não quitados, conversas recentes, recomendações e favoritos.
- `/cliente/decoradoras`, `/cliente/fotografos`, `/cliente/filmmakers`, `/cliente/floriculturas` e `/cliente/lugares`: implementação única em `/cliente/[categoria]`.
- `/cliente/profissionais/[id]`: apresentação, regiões, horários, preço informado, portfólio paginado, parceiros, favorito e conversa interna.
- `/cliente/conversas` e `/cliente/conversas/[id]`: conversas privadas.
- `/cliente/gastos` e `/cliente/gastos/[id]`: propostas, contratos, pagamentos, parcelas e histórico paginados.
- `/cliente/favoritos` e `/cliente/configuracoes`: favoritos privados e atualização dos dados/orçamento.
- `/perfil-publico`, `/conversas`, `/conversas/[id]` e `/conversas/contratos/[id]`: integração no SaaS ativo da decoradora.
- `/sitedoamor/providers`, `/sitedoamor/providers/[id]`, `/sitedoamor/marketplace` e `/sitedoamor/categorias`: publicação de profissionais, clientes do portal, categorias e métricas agregadas. As telas anteriores do admin e sua segunda verificação continuam protegidas.
- `/profissional`, `/profissional/perfil`, `/profissional/conversas/[id]` e `/profissional/contratos/[id]`: caixa de entrada e perfil mínimos para uma identidade Supabase já existente, vinculada pelo administrador a um profissional independente. Não é outro SaaS nem um terceiro fluxo público de cadastro.

`decpro_accounts` persiste `decorator`, `client` ou o papel interno `provider`. Login lê esse registro no servidor. Guardas impedem clientes no SaaS e decoradoras no portal. Contas anteriores são preservadas como decoradoras. O administrador permanece no fluxo separado `/sitedoamor/*`.

Uma organização ativa pode criar um único `provider_profile` vinculado por `organization_id`. Outros profissionais usam a mesma entidade e uma categoria. Perfis sem organização nem responsável podem ser preparados pelo admin, mas ficam inativos. Para publicar e responder, vincule uma identidade Supabase real; administradores globais não podem ser atribuídos como responsável padrão desses perfis.

## Tabelas novas

| Grupo | Tabelas |
|---|---|
| Identidade | `decpro_accounts`, `client_profiles` |
| Profissionais | `provider_categories`, `provider_profiles`, `provider_service_areas`, `provider_portfolio`, `provider_partnerships` |
| Descoberta | `client_favorites` |
| Conversas | `conversations`, `messages` |
| Gastos | `client_contracts`, `contract_installments`, `contract_payments`, `contract_history` |

Categorias iniciais: decorator, photographer, filmmaker, florist, venue, ceremonial, furniture_rental, sweets e other. São editáveis/extensíveis pelo admin, sem uma tabela ou sistema separado para cada profissão.

## Segurança e RLS

Todas as 14 tabelas novas têm RLS e leitura autenticada limitada ao contexto permitido. Não há grants de escrita direta para `authenticated`; mutações passam por RPCs com validação. Anônimos não podem ler nem executar as operações privadas.

- Cliente lê seu próprio perfil, orçamento e favoritos; apenas profissionais publicados de organizações ativas são descobertos.
- Profissional gerencia somente seu perfil ou o perfil de sua organização ativa. Nenhuma alteração move uma organização ou permite editar um perfil alheio.
- Somente participantes leem conversas, mensagens, contratos, parcelas, pagamentos e histórico.
- Profissionais recebem nomes de clientes por RPCs específicas; não ganham leitura dos orçamentos de outros clientes.
- Admin pode gerenciar publicação, categorias e visualizar dados administrativos/contagens. Não recebe uma policy de leitura global de mensagens ou contratos privados.
- A identidade do remetente é definida por `auth.uid()`, não por entrada do cliente.
- Mudanças de papel e vínculo com organização usam trava transacional por usuário. Cliente/provider não pode ingressar no SaaS como uma decoradora.
- Confirmação de pagamentos e limites de saldo usam travas no contrato; a cliente não pode confirmar seu próprio pagamento ou alterar valores por REST direto.
- Storage é privado. Cliente assina apenas arquivos efetivamente publicados em avatar/capa/portfólio de um perfil visível; arquivos não publicados não ficam acessíveis. Uploads ficam restritos ao responsável/admin, com limite distribuído.

## RPCs

Identidade: `decpro_register_client_account`, `decpro_save_client`.

Descoberta: `decpro_client_summary`, `decpro_discover_providers`, `decpro_toggle_favorite`.

Conversas: `decpro_start_conversation`, `decpro_conversation_list`, `decpro_conversation_detail`, `decpro_send_message`, `decpro_read_messages`.

Contratos: `decpro_create_contract`, `decpro_accept_contract`, `decpro_contract_page`, `decpro_contract_info`, `decpro_contract_balance`, `decpro_next_contract_due`, `decpro_upcoming_client_payments`, `decpro_add_installment`, `decpro_report_payment`, `decpro_confirm_contract_payment`.

Profissionais/admin: `decpro_save_provider`, `decpro_set_partner`, `decpro_save_provider_image`, `decpro_remove_provider_image`, `decpro_take_provider_upload`, `decpro_provider_owner_options`, `decpro_provider_partner_options`, `decpro_admin_marketplace`, `decpro_admin_category`.

Helpers de autorização são internos ao contrato de RLS; não retornam conteúdo privado de conversas. Todas as funções usam `search_path` restrito e grants explícitos.

## Descoberta, orçamento e desempenho

Cidade/UF iniciais vêm do perfil. Região temporária usa parâmetros de URL e é preservada entre categorias e ao abrir um perfil. Alterar a pesquisa não modifica o cadastro. Regiões são declaradas em `provider_service_areas`; não há geolocalização presumida.

Busca, categoria, região, evento, preços, disponibilidade declarada, ordenação e favoritos são filtrados no PostgreSQL, com páginas de 12 resultados. “Respeitar meu orçamento” começa ligado: orçamento disponível = orçamento cadastrado − contratos confirmados. Desligá-lo retira essa restrição. Preços não informados aparecem como “Valor sob consulta”. Não há estrelas, avaliações fictícias ou disponibilidade de datas inventada.

Recomendação é determinística: filtros da região e orçamento, disponibilidade declarada, preço e nome como desempate. Não é apresentada como IA.

Conversas usam páginas de 20. Mensagens usam cursor composto de timestamp e UUID, em blocos de 40, mantendo apenas um bloco de histórico na tela. Contratos usam páginas de 12; pagamentos, parcelas, histórico e portfólio também são paginados. Última mensagem, não lidas e saldos são agregados somente para a página retornada. Índices cobrem região, categorias, cursores, participantes, contratos e imagens.

Imagens passam pelo pipeline Sharp existente: entrada até 3 MB, até 16 MP, remoção de metadata, WebP até 1600 px e thumbnail até 640 px. Miniaturas assinadas são obtidas em lote, com lazy loading. Portfólio e parceiros têm limites por perfil, validados no banco.

## Chat e gastos

O botão de conversa abre o chat DecPro; não abre WhatsApp. Supabase Realtime observa somente o ID da conversa, respeitando SELECT RLS. Há recuperação ao focar a janela e consulta periódica quando visível. Falha de envio preserva o texto para nova tentativa. Não lidas e leitura são persistidas no banco.

Profissional envia proposta com valor, entrada percentual/fixa e vencimento explícito ou número configurável de dias antes da data do evento. A cliente confirma a contratação. Só contratos confirmados comprometem orçamento.

Cliente informa pagamentos variáveis; profissional confirma ou recusa. Somente confirmações reduzem a dívida. Pagamentos pendentes reservam capacidade para impedir registros que excedam o saldo. Banco calcula entrada, somas, orçamento disponível e próximos vencimentos. Parcelas mais antigas são amortizadas primeiro; parcelas atrasadas continuam visíveis e contratos quitados deixam de aparecer nos próximos pagamentos. Não existe gateway ou cobrança online.

Componentes compartilhados: `PortalShell`, `ProviderCard`, `ProviderGrid`, `ProviderFilters`, `LocationSelector`, `BudgetFilter`, `ProviderProfile`, `Portfolio`, `PartnerList`, `ProviderEditor`, `ProviderPicker`, `ConversationList`, `ChatWindow`, `ExpenseSummary`, `ContractCard` e paginação.

## Validação

Comandos: `npm run lint`, `npm run build`, `npm test`. Os testes SQL executam as migrations reais em PostgreSQL local com roles e RLS, incluindo isolamento, pagamentos e as verificações anteriores de 100.000 registros operacionais. Testes de servidor verificam redirecionamento por papel, cadastro independente e cursor. Testes de renderização verificam dados reais recebidos, ausência de ratings inventados, orçamento e links.

`node scripts/audit-marketplace-ui.mjs` verifica redirecionamentos HTTP sem sessão em um build local iniciado na porta 3100 e renderiza componentes com fixtures exclusivamente de teste em Chrome: listagem, perfil, chat e gastos, nas larguras 1440, 1280, 1024, 768 e 390. Nenhum dado dessas fixtures é gravado no Supabase ou incluído nas telas de produção.

Depois de aplicar as migrations, faça uma validação no seu ambiente com uma cliente e um profissional em duas sessões: descobrir o perfil, iniciar conversa, trocar mensagens via Realtime, propor/aceitar contrato, informar pagamento e confirmá-lo. As migrations não foram aplicadas ao Supabase remoto nesta tarefa e o teste local não confirma configuração/rede do Realtime hospedado.
