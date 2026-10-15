# DecPro — Macrofase 4 + 5

Implementação local em 11/10/2026, dividida em **4A → 4B → 5A → 5B → 5C**. A base remota informada já contém a Fase 3, até `202610100001_decpro_planning.sql`. As migrations anteriores permanecem intactas. Nenhuma migration foi executada no Supabase remoto e nenhum deploy foi realizado.

## Aplicação manual das migrations

Executar integralmente, uma vez e nesta ordem, depois da Fase 3:

1. `supabase/migrations/202610110001_decpro_advanced_operations.sql`
2. `supabase/migrations/202610110002_decpro_event_sites.sql`
3. `supabase/migrations/202610110003_decpro_growth.sql`
4. `supabase/migrations/202610110004_decpro_recommendations.sql`
5. `supabase/migrations/202610110005_decpro_notifications.sql`

Cada arquivo possui transação e `NOTIFY pgrst, 'reload schema'`. Não reaplicar as migrations antigas. As extensões de funções existentes preservam assinaturas e validam o corpo esperado antes de alterá-lo; uma base divergente faz a transação falhar sem aplicação parcial. A aplicação remota e a validação posterior com contas reais permanecem manuais.

O DecPro continua registrando valores e pagamentos externos. Esta macrofase não gera PIX, boletos, checkout, split, carteira, gateway, antifraude ou webhooks bancários. As Fases 6 e 7 não foram iniciadas.

## Estruturas existentes reutilizadas

Organizações, membros, clientes externos e contas de clientes, providers/categorias/áreas/portfólio/parcerias, eventos, acervo e reservas, CRM/leads/propostas/versões, contratos/parcelas/pagamentos/financeiro, favoritos, chat, reputação/disponibilidade, `event_tasks`, `event_day_schedule`, convidados/grupos/mesas, `planning_history`, `planning_reminders`, quotas de escrita/upload e pipeline Sharp/Storage.

### Novas tabelas

| Tabela | Finalidade |
|---|---|
| `inventory_incidents` | Quantidade indisponível, dano, manutenção, baixa e restauração |
| `inventory_movements` | Histórico imutável de movimentações físicas e ocorrências |
| `event_crew` | Pessoas e funções de cada evento, sem criação de contas externas |
| `operation_vehicles` | Cadastro simples de veículos da organização |
| `event_loads` | Cargas, horários, percurso e responsável |
| `event_load_items` | Distribuição das reservas existentes entre cargas |
| `event_sites` | Um site configurável por evento existente |
| `marketplace_search_daily` | Contadores agregados de buscas e ausência de oferta |
| `notification_preferences` | Preferências do próprio usuário |
| `notification_receipts` | Leitura/dispensa individual dos lembretes existentes |
| `decpro_private.public_access_attempts` | Throttle público com quantidade limitada de buckets |

São **10 tabelas públicas e uma tabela privada de controle**, sem recriar reservas, convidados, calendário, CRM, contratos ou um segundo ledger de notificações.

### Colunas adicionadas às tabelas existentes

| Tabela | Colunas |
|---|---|
| `inventory_items` | `internal_code`, `scan_id`, `warehouse`, `sector`, `aisle`, `shelf`, `acquisition_cost`, `operational_notes` |
| `inventory_reservations` | `progress`, `checked_at` |
| `event_day_schedule` | `public_visible` |
| `event_guests` | `max_companions`, `dietary_editable`, `invitation_hash`, `invitation_expires_at`, `public_responded_at` |
| `provider_categories` | `seo_slug` |
| `provider_profiles` | `public_discovery`, `public_phone`, `public_whatsapp`, `public_slug` |
| `planning_reminders` | `recipient_user_id`, `category`, `source_kind`, `source_record_id`, `link` |

Nome, categoria, descrição, foto, quantidade total e preço opcional de locação continuam nos campos anteriores do acervo. Reservado, disponível, em uso e indisponível são derivados. `planning_reminders.organization_id` permite nulo apenas quando existe destinatário individual, para atender profissionais independentes sem inventar organização.

## 4A — Operação avançada

Rotas: `/acervo/operacao`, `/acervo/escanear`, `/acervo/etiquetas` e `/eventos/[id]/operacao`. O evento oferece resumo/separação, acervo, cargas, equipe, retorno, danos/manutenção, histórico e veículos. Cronograma e pendências abrem o planejamento existente.

Os códigos `ACV-…` são gerados a partir do identificador do item e permanecem estáveis. O QR contém somente `decpro-item:<scan_id UUID>`. Não contém sessão, autorização, evento, cliente, telefone ou valores. Resolver o QR e qualquer movimentação exigem sessão e permissão sobre a organização. Etiquetas imprimem DecPro, nome, código e QR em impressora comum.

A câmera é iniciada por ação explícita, usa a câmera traseira quando suportada, encerra os tracks ao sair/fechar e usa `BarcodeDetector`. Navegadores sem esse recurso oferecem digitação do identificador impresso. HTTPS e autorização da câmera no dispositivo são necessários; a Permissions-Policy libera câmera somente nas duas telas do leitor.

As quantidades por etapa são cumulativas: `picking`, `picked`, `loaded`, `in_transit`, `delivered`, `assembled`, `in_use`, `disassembling`, `returning`, `returned`, `checked`. Movimentações parciais não ultrapassam a etapa anterior nem a reserva. A mesma chave de operação não movimenta duas vezes. O registro auditável conserva ator, item, evento, quantidade, ação e horário.

O PostgreSQL serializa escritores pelo mesmo advisory lock do item. Capacidade considera o pico de reservas conflitantes e todas as ocorrências ainda indisponíveis. Uma reserva com material carregado pendente de retorno ocupa conservadoramente sua quantidade inteira: começa na menor data entre reserva e primeiro carregamento e continua além do retorno previsto até o material retornar. Assim, carregamento antecipado e atraso de retorno não liberam estoque indevidamente. A conferência final completa libera a reserva, preservando seus registros.

Danos reais podem tornar uma reserva já existente insuficiente; o histórico da ocorrência permanece correto e novas reservas/carregamentos são bloqueados. O retorno não depende de esconder o dano. Restaurar retira a quantidade da indisponibilidade; manutenção continua indisponível; baixa definitiva permanece no histórico e não pode ser restaurada. Fotografias usam o pipeline existente, incluindo thumbnail, com leitura privada da organização.

A equipe aceita membro selecionado da organização ou pessoa externa com nome, função, telefone, horário e responsabilidade. Uma pessoa externa não recebe Auth/login. Veículos e responsáveis de cargas são validados por organização/evento. A soma distribuída entre cargas não ultrapassa a reserva; atribuição e remoção de quantidades são auditadas.

Links Google Maps/Waze têm host fixo e origem/destino codificados. Ao salvar uma carga, opções explícitas podem inserir/atualizar saída e chegada no `event_day_schedule` e criar tarefa de conferência em `event_tasks`. Chaves únicas impedem duplicação. O cronograma admite a faixa existente de -1 a +7 dias do evento; horários são interpretados em `America/Sao_Paulo`. Atividades novas são internas e não se tornam públicas automaticamente.

Listagens e itens de cargas usam páginas de 24. As opções de veículos, equipe e reservas também têm navegação paginada. Seleções já atribuídas são preservadas ao editar uma carga.

## 4B — Site do evento e RSVP fechado

Site público: `/e/[slug]`. Gestão da cliente: `/cliente/sites` e `/cliente/sites/[id]`. Gestão profissional de cliente externo: `/eventos/[id]/site`. Ambas oferecem prévia autenticada, edição, publicação/despublicação, cópia de links, fotos e acompanhamento de RSVP.

Estado inicial `draft`; publicação somente após confirmação. Estados adicionais: `published`, `unpublished`, `archived`. Slug único, sanitizado e com lista de reservados; traversal, URLs e caracteres perigosos são recusados. Privacidade inicial **privada por convite**; RSVP aberto não existe nesta entrega.

Templates: clássico, minimalista, romântico e moderno. Personalização limitada a título/subtítulo/textos, história, dress code, FAQ, cores hexadecimais, seções, capa e galeria de até 20 imagens. Fotos podem ser removidas da seleção. Data, horário e local usam o evento existente. Contagem regressiva usa a data corrente do banco no fuso de São Paulo.

O DTO público é explícito: conteúdo publicado, data/local, imagens selecionadas e até 100 atividades individualmente marcadas com `public_visible`. Não entrega contas, CPF, CRM, financeiro, contratos, pagamentos, tarefas privadas, notas internas, documentos ou a lista de convidados. Textos são renderizados como texto pelo React. Nenhum texto personalizado vira HTML executável.

Convites são gerados para convidados existentes. O token de 64 caracteres hexadecimais deriva de dois UUIDs aleatórios; o banco armazena apenas SHA-256 e expiração de 180 dias. Gerar novamente revoga o token anterior; também existe revogação explícita. O link usa fragmento `#convite=…`, retirado antes de abrir o convite. O servidor mantém uma cookie HttpOnly, Secure em produção, SameSite Strict, limitada ao site, por até 30 dias. A expiração e a revogação no banco continuam prevalecendo.

O lookup devolve apenas o convidado correspondente, sem guest UUID, telefone, grupo ou mesa. Tokens inválidos/expirados e UUIDs de convidados retornam a mesma resposta vazia. Não existe busca pública por nomes nem cadastro público de convidados. O RSVP permite confirmar/recusar, acompanhantes até o limite autorizado e alimentação apenas quando permitida. Reenvio da mesma resposta não duplica histórico ou notificações. Grupos são preservados; recusa libera mesa; aumento autorizado de acompanhantes que excederia a capacidade remove a atribuição de mesa, sem expor o mapa privado.

Imagens ficam no bucket privado `decpro-event-sites`. O proxy de imagem é do mesmo domínio e usa cliente anônimo com chave publicável e contexto do convite; as policies verificam o token e a imagem selecionada. Headers de contexto sozinhos não autorizam acesso. Prévia usa a sessão do gestor. Não há `service_role` como bypass. Objetos não selecionados, sites despublicados e convites revogados deixam de ter acesso público.

Todo site pessoal começa com **noindex**. Somente modo público com autorização explícita de indexação participa do sitemap. Metadata/Open Graph de site privado permanece genérica, sem nome de convidado, token, imagens privadas ou conteúdo do evento.

## 5A — SEO, descoberta e demanda

Uma rota genérica `/[category]/[region]` serve categorias reais, como `/decoradoras/assis-sp`, `/fotografos/assis-sp`, `/filmmakers/assis-sp`, `/floriculturas/assis-sp` e `/espacos/assis-sp`. O perfil amigável é `/p/[slug]`.

Publicação sem login é **opt-in** por `public_discovery`. Provider precisa continuar ativo e visível pelas regras existentes. Telefone e WhatsApp têm autorizações independentes, inicialmente desligadas. A configuração está no editor do perfil profissional.

Threshold local: **três providers públicos válidos distintos que atendam a região**, incluindo áreas de atendimento reais. Abaixo disso, a página é noindex e não entra no sitemap. Providers não são contados duas vezes por atenderem a mesma cidade por duas relações. Páginas de paginação têm canonical para a página principal; listagens são SSR com lotes de 12.

Title, description, canonical, Open Graph e Twitter usam fatos publicados. JSON-LD usa `ProfessionalService`, `BreadcrumbList` e avaliações existentes. `AggregateRating` só aparece com avaliações válidas; zero avaliações mantém rating nulo e não emite um agregado inventado. JSON-LD escapa caracteres que poderiam encerrar a tag script e recebe o nonce CSP.

Sitemap dinâmico usa lotes de 500 e inclui apenas perfis opt-in, regiões acima do threshold e sites pessoais públicos explicitamente indexáveis. Não inclui admin, cliente, CRM, dashboard ou áreas privadas. Acima de 49.999 entradas adicionais, exige particionamento explicitamente, sem truncamento silencioso. Robots/noindex são medidas de descoberta; autorização continua no servidor/RLS.

Buscas autenticadas da primeira página, fora de favoritos, incrementam `marketplace_search_daily`: dia, categoria, cidade, UF, data opcional, buscas, buscas vazias e soma de resultados. Não armazenam termos livres, nome, telefone, IP ou usuário. Não contamos crawler como demanda de cliente. `/sitedoamor/demanda` mostra últimos 30 dias, contagens, média de resultados e oferta pública por região/categoria, com paginação e as barreiras administrativas existentes.

## 5B — Comparação e recomendação determinística

Cliente seleciona até quatro providers no marketplace e abre `/cliente/comparar`. A seleção fica somente na memória do componente, sem gravar dados privados em localStorage. O RPC exige cliente e um a quatro UUIDs distintos; providers indisponíveis/inativos para leitura não aparecem.

Comparação apresenta nome/imagem/categoria/região, preço inicial, disponibilidade na data, experiência declarada, verificação, rating/contagem reais, tempo de resposta quando há amostra suficiente e parceria comprovada. Ausências permanecem “não informado”, “sob consulta”, “amostra insuficiente” ou sem avaliações.

Orçamento restante usa a função existente: orçamento da cliente menos valores dos contratos comprometidos, inclusive os quitados. Recebimentos não liberam orçamento. O toggle “Respeitar meu orçamento” continua disponível.

O motor SQL compartilhado filtra categoria, região/áreas, tipo de evento, preço e favoritos. Na ordenação recomendada, disponibilidade real precede preferência pela cidade de origem; em seguida entram orçamento, parceria real, reputação suavizada existente, volume de avaliações e completude. Nome/UUID estabilizam empates. Uma opção disponível que atende a região fica acima de parceiro local indisponível. Ordenações por preço e recência continuam disponíveis.

Explicações derivam dos próprios fatos: atende cidade, disponível na data, preço inicial dentro do orçamento, perfil verificado, bem avaliado e parceiro da decoradora vinculada a evento da própria cliente. “Bem avaliado” exige pelo menos cinco avaliações válidas e média >= 4,5. Nenhuma explicação afirma que IA escolheu o provider.

## 5C — PWA, central interna e adapters

Manifest nativo do Next, ícones PNG 192/512 e maskable, theme color e display standalone tornam a instalação disponível quando o navegador permitir. O botão aparece somente quando existe um install prompt real. Safari/iOS pode usar a instalação pelo menu do navegador. A PWA exige HTTPS em uso real.

`public/sw.js` armazena somente assets locais públicos de branding, ícones, `/_next/static/` e `/offline.html`, em GET sem query string. Não guarda páginas privadas, mensagens, financeiro, convidados, contratos, admin, respostas de API, imagens assinadas, imagens privadas de eventos ou mutações. Navegações usam rede; falha de conexão apresenta uma página genérica. Não há fila offline ou promessa de salvar alterações sem conexão. Troca de versão remove caches antigos dessa PWA. O script do worker tem `Cache-Control: no-store`.

`/notificacoes` centraliza `planning_reminders`, acrescentando destinatário individual e recibos de leitura/dispensa. Novas mensagens, leads, proposta enviada/aceita, pagamento informado, RSVP e avaliação geram notificações internas por triggers. Tarefas com prazo e evento próximo continuam nos lembretes/automações da Fase 3. Preferências controlam mensagens, comercial, planejamento, financeiro, RSVP e avaliações. Títulos de notificações não contêm mensagem privada nem nome/telefone de convidado.

Acesso é recalculado pela relação atual: conversa, lead, proposta, contrato, evento ou provider. Outro membro da organização não lê/dispensa uma notificação pessoal de cliente. Leitura e dispensa individuais não alteram a central de outro usuário. Atualização das automações de planejamento mantém notificações pessoais. O caso de proposta aceita pela própria cliente vinculada a um evento também preserva a proteção de agenda e a atualização comercial autorizada.

WhatsApp nível 1 usa `https://wa.me/…` apenas quando o provider permite o número profissional. O validador rejeita URLs arbitrárias e números inválidos. Contatos privados de clientes não são publicados. As colunas privadas `provider_profiles.phone/whatsapp` não têm SELECT genérico para authenticated: leitores recebem contatos permitidos pelo RPC; gestor e administrador com desafio válido podem editar os contatos próprios/autorizados. Os editores anteriores foram adaptados.

WhatsApp nível 2 e push têm uma interface **server-only** em `src/lib/notifications/delivery.ts`. Sem configuração, estado `unconfigured`; com chaves/provider informado, estado `inactive`. Não existem assinaturas push, transporte externo, fornecedor contratado nem envio automático ativo. `send()` informa `sent:false`. A chave privada nunca vai ao browser. O listener preparado do worker usa texto genérico e abre somente a central autenticada.

## API e permissões

RPCs novos, por domínio:

- Operação: `decpro_move_inventory`, `decpro_inventory_incident`, `decpro_resolve_inventory_incident`, `decpro_operation_save`, `decpro_assign_load_item`, `decpro_inventory_scan`, `decpro_operations_page`, `decpro_attach_incident_image`.
- Site/convite: `decpro_save_event_site`, `decpro_publish_event_site`, `decpro_set_public_schedule`, `decpro_create_guest_invitation`, `decpro_event_site_dto`, `decpro_guest_invitation_dto`, `decpro_public_rsvp`, `decpro_attach_site_image`, `decpro_remove_site_image`, `decpro_take_site_upload`, `decpro_site_image_path`.
- SEO/demanda/contatos: `decpro_set_public_provider`, `decpro_public_profile`, `decpro_public_local_page`, `decpro_public_index_page`, `decpro_admin_marketplace_demand`, `decpro_provider_contact`.
- Comparação: `decpro_compare_providers`.
- Central: `decpro_notification_preferences`, `decpro_save_notification_preferences`, `decpro_notifications_page`, `decpro_read_notification`.

Helpers de audit, quota pública, agregação de confiança, geração de notices, explicações e triggers não são APIs de mutação dos usuários. As migrations contêm as assinaturas completas. Funções existentes de pico/capacidade, ranking, descoberta, lembretes e proteção de agenda foram estendidas preservando os recursos anteriores.

RLS em todas as novas tabelas; escrita direta pelos papéis comuns revogada, exceto campos já editáveis do acervo pelo fluxo existente. RPCs validam tenant, membro, evento, destinatário, limite e relações. FKs e índices únicos aplicam escopo/idempotência no banco. Todas as funções privileged fixam `search_path`. Cliente não acessa acervo; provider de outra organização não lê operação; anon não lê o banco interno.

Storage preserva fronteiras restritivas diante de policies permissivas anteriores. SELECT anônimo de objetos é permitido somente nas referências públicas/convites válidos. Helpers booleanos antigos usados nas policies PUBLIC recebem EXECUTE anon porque o PostgreSQL pode inicializá-los em consultas de outros buckets; eles continuam recusando identidade nula. Teste com policy permissiva propositalmente ampla confirma que os buckets privados antigos permanecem fechados.

## Rate limiting e limites

Lookup de convite e RSVP: até **30 tentativas por minuto/bucket**. Leitura de site, perfil e região: até **120 por minuto/bucket**. Cada família usa apenas 256 buckets derivados de hash, sem guardar IP/token/PII e sem crescimento ilimitado com entradas inválidas. Os buckets são compartilhados: trata-se de proteção local no PostgreSQL, não de rate limit individual por IP. Pode haver contenção entre acessos que caem no mesmo bucket.

Quotas anteriores de escrita e upload são reutilizadas; upload segue limite de 60/10 minutos do usuário e arquivo de 3 MB, formatos JPG/PNG/WebP de entrada, decoder Sharp, pixel limit, metadata strip, WebP e thumbnail. Cores, textos, FAQ, coleções, UUIDs e planos de carga possuem limites adicionais. Chaves únicas e locks garantem idempotência/concor­rência. HTML de sessão tem `private, no-store` por causa do nonce e das autorizações.

Não foi configurado rate limiting remoto em CDN/WAF/proxy nem armazenamento distribuído por IP. Antes de ativar grande tráfego público, configurar essa camada separadamente e dimensionar os limites conforme o uso real. Esta entrega não configura infraestrutura remota, push, WhatsApp ou cron.

## Variáveis e passos manuais

Usar as variáveis Supabase publicáveis já existentes. `DECPRO_SITE_URL`, já existente, deve conter a origem HTTPS real para canonical, sitemap e links. `NEXT_PUBLIC_SITE_URL` é alias opcional de fallback da origem; prefira `DECPRO_SITE_URL`.

Novas variáveis opcionais, sem ativação de envio:

| Variável | Situação |
|---|---|
| `VAPID_PUBLIC_KEY` | Reservada ao adapter de push |
| `VAPID_PRIVATE_KEY` | Exclusivamente server-only |
| `VAPID_SUBJECT` | Identificação de contato para transporte futuro |
| `WHATSAPP_PROVIDER` | Identifica adapter futuro, sem credenciais ou fornecedor obrigatório |
| `NEXT_PUBLIC_SITE_URL` | Alias opcional da origem pública |

Nenhuma dessas variáveis é necessária para operação, sites, SEO, comparação ou central interna. Informar VAPID/provider ainda não conecta transporte. Nenhum fluxo novo exige chave service-role.

Depois das migrations: configurar a origem real/HTTPS; verificar Auth/Storage com contas de organizações/clientes/providers distintos; configurar os sites em rascunho, publicação e convites; optar explicitamente por perfil/contatos públicos; liberar câmera no dispositivo; testar etiquetas em impressão comum; conferir instalação no navegador. Executar o job existente de planejamento pela ação autorizada ou por manutenção SQL já configurada quando forem necessários lembretes derivados atualizados. Não criar cron remoto nesta entrega.

## Validação

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
node scripts/audit-availability-concurrency.mjs --bin <diretório de PostgreSQL local>
# Servidor de produção local em 127.0.0.1:3109:
node scripts/audit-macrophase-ui.mjs
node scripts/audit-planning-ui.mjs
```

Testes locais aplicam as migrations em ordem em bancos descartáveis. A suíte mantém os testes anteriores e acrescenta operação física, stock antecipado/retorno atrasado, double scan, QR/etiquetas, equipe/cargas/cronograma, isolamento, sites/slug/publicação/DTO, convites/RSVP/limites, Storage adversarial, SEO/metadata/sitemap/schema, comparação/ranking, analytics, cache/offline, preferências e geração de notificações.

Concorrência usa backends PostgreSQL independentes com barreira observável em `pg_stat_activity`: cinco cenários anteriores de disponibilidade, três de mesas, disputa da última unidade, double scan simultâneo e RSVP simultâneo. Auditoria visual usa componentes React reais com fixtures sintéticas isoladas e estilos/fontes da aplicação nas larguras 1440, 1280, 1024, 768, 390 e 360. Não usa sessão real nem altera Supabase. Câmera física, instalação em dispositivos e publicação remota exigem a verificação manual acima.

Resultado final: **352 testes passaram, zero falhas**, incluindo os testes anteriores. **11 cenários concorrentes** passaram em PostgreSQL real. A auditoria visual concluiu **114 verificações novas e 108 de regressão** nas seis larguras solicitadas, sem overflow horizontal; 15 rotas privadas redirecionaram visitantes sem sessão. `npm run lint` e `npm run build` passaram. `git diff --check` passou.

Relatórios, log da suíte e capturas: [evidências de validação](audits/phase-4-5/README.md). O build mantém o aviso anterior do Next/Turbopack sobre a tabela de fallback da Google Sans Flex; a compilação preserva a fonte solicitada. Essas evidências locais não substituem a verificação manual de Auth/Storage, câmera e instalação em dispositivos reais depois da aplicação das migrations.
