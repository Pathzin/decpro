# DecPro — evolução funcional, identidade e mobile

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Revisão posterior das migrations ainda não aplicadas: [relatório de imutabilidade, assinaturas, suporte e RLS](PENDING-MIGRATIONS-REVIEW.md). Essa revisão substitui os detalhes anteriores correspondentes; a validação atual tem 668 testes aprovados.

Implementação local em 17/10/2026. Sem commit, push, deploy ou aplicação remota de SQL. O workspace já continha alterações anteriores; elas foram preservadas. As evidências usam Next de produção, Chrome com emulação de toque e PostgreSQL isolado; a autenticação do transporte é simulada.

1. **Arquitetura anterior.** `provider_categories` já era um catálogo dinâmico. O cadastro e o perfil persistiam `category_id`, mas o wizard profissional usava as mesmas seis etapas globais para qualquer fornecedor. Sidebar, navegação independente e admin mantinham suas próprias listas. O sistema já possuía CRM/leads, `supplier_requests`, `quotes`, `quote_versions`, `client_contracts`, recebimentos, conversas, notificações, planejamento, inventário, sites/RSVP e parcerias.

2. **Problemas confirmados.** A categoria não determinava as ferramentas/formulários; o envio da proposta era separado do editor; a comparação SQL com versão NULL permitia salvar um rascunho sem conferir a versão; contratos comerciais podiam ser ativados sem uma etapa de assinatura; não havia canal oficial de atendimento de sites. A home mobile dependia do menu para quase todos os destinos. Superfícies claras pouco distintas e footer excessivamente alto enfraqueciam a hierarquia.

3. **Matriz de capabilities.** A configuração inicial está em `src/lib/category-capabilities.ts` e é gerada para `provider_category_capabilities` por `scripts/seed-category-capabilities.mjs`. Em execução, o servidor consulta a configuração do banco e resolve a categoria do perfil real. `getNavigationForRole`, `getMobileShortcuts` e `hasCapability` centralizam o uso. A tabela detalhada está ao final deste documento.

4. **Categorias encontradas.** Foram mapeados os 21 IDs existentes nas migrations do repositório. Categorias adicionais recebem um core seguro e campos genéricos, sem inventário ou planejamento global por padrão. Nenhum catálogo remoto foi consultado.

5. **Core comum.** Identidade/perfil, mensagens, notificações, serviços/eventos, propostas, contratos, financeiro, agenda e rede profissional reaproveitam os módulos existentes. Páginas operacionais continuam exigindo uma organização ativa/autorizada. Contas independentes históricas mantêm seus acessos existentes; esta entrega não cria organizações nem concede acesso operacional a elas automaticamente.

6. **Módulos específicos.** Decoração, locação, vestuário e iluminação recebem inventário quando aplicável; outras categorias recebem logística conforme a matriz. Somente cerimonial recebe a visão global no seed. Fotografia, vídeo, buffet, floricultura, espaços e demais prestadores usam um wizard de serviço em quatro etapas, com seus próprios campos. Os dados são gravados em `events.service_category_id` e `events.service_details`. O rascunho continua usando o intake existente. O cliente conserva o planejamento global. Recomendações globais de fornecedores permanecem no wizard de planejamento; o prestador específico não recebe perguntas globais sobre contratação de outras categorias.

7. **Causa reproduzida do erro de proposta.** O editor chamava `saveCommercialProposal`, enquanto outro formulário chamava `decpro_send_proposal` apenas com `quote_id` e versão. Preencher valores e clicar no envio desse segundo formulário não salvava os dados editados. O banco recebia um rascunho incompleto e devolvia `Complete a valid proposal first`, convertido na mensagem genérica apresentada ao usuário. A reprodução é local; não houve inspeção da proposta da conta remota. A mensagem antiga também cobria falhas legítimas de versão e autorização, que continuam sendo rejeitadas.

8. **Correção.** “Salvar e enviar proposta” envia o payload atual para uma única transação: validação da categoria, salvamento, recálculo e publicação da versão esperada. Se o envio falhar, o salvamento dessa tentativa é revertido. Ausência de validade recebe uma data explícita de 15 dias no snapshot. Descontos/entrada opcionais vazios tornam-se zero. A versão NULL também é rejeitada no RPC legado de salvamento. Há teste que reproduz a falha do envio separado e passa com a transação nova.

9. **Site do evento.** `/cliente/sites` começa perguntando o tipo e aceita data, cidade, anfitriões e preferências opcionais. O pedido estruturado e “Tipo de evento: …” ficam persistidos. Depois abre uma conversa normal em `/cliente/sites/atendimento/[id]`. `/sitedoamor/sites` mostra cliente, tipo/data, status, última mensagem e não lidas; `/sitedoamor/sites/[id]` permite responder. O canal oficial possui tabelas próprias porque não existia um canal equivalente entre cliente e equipe DecPro. Não consulta nem autoriza acesso às conversas privadas cliente–profissional. O gerenciador de sites/convites já existentes permanece acessível em uma seção recolhível.

10. **Orçamentos.** O destino profissional principal é `/comercial/propostas`, agora intitulado Orçamentos, com novas solicitações/atendimentos e propostas reais. As ações levam ao lead ou à proposta existente. A interface mostra valores e situação sem duplicar o motor comercial. O módulo antigo `/orcamentos` permanece acessível como “Orçamentos anteriores”.

11. **Revisão.** O fluxo existente cria v2 como rascunho, mantém v1 imutável e publica outra notificação ao enviar v2. O cliente não recebe campos não publicados. Os campos da solicitação alimentam o rascunho somente quando a categoria permanece compatível; datas de solicitações sem evento operacional também ficam congeladas na versão enviada. Aceite de versão antiga e edição depois do aceite são bloqueados. Campos específicos do serviço e seus rótulos entram no snapshot, assim como dados do evento vinculado.

12. **Notificações.** Reutilizam `planning_reminders`, preferências, recibos de leitura, navegação e transporte de inbox existentes. Incluem solicitação enviada, proposta recebida/revisada, resposta, contrato para assinatura, assinatura, mensagens, financeiro, atendimento de site e parcerias. Acesso ao destino é revalidado. Contadores de mensagens, solicitações e notificações usam agregações reais; nenhum número é inventado. O transporte continua com Realtime existente e polling de fallback.

13. **Contratos.** Novos contratos derivados de proposta usam exatamente `quote_version_id` aceito e um documento congelado com partes, serviço, itens, valores, condições e datas. O total e as condições não são aceitos silenciosamente do formulário. Contratos existentes mantêm o comportamento legado. O registro manual de contrato externo foi preservado em “Mais opções”; não é a ação principal do fluxo de propostas.

14. **Assinatura.** O profissional envia o documento; o cliente autenticado lê e confirma “Li e concordo…”. São registrados contrato, versão, hash SHA-256, signatário, responsável, método, consentimento e horário do servidor. O registro físico exige data e confirmação do responsável, com o upload protegido existente como anexo opcional. Depois de assinado, o profissional deve revisar e confirmar antes da ativação. O guard de agenda só recebeu uma exceção estreita para o cliente registrar a assinatura de um documento proposto sem alterar qualquer dado de reserva. Não há alegação de ICP-Brasil, Gov.br ou assinatura qualificada. `/contratos/[id]/imprimir` entrega documento autorizado, responsivo, sem cache público, com impressão A4/salvamento pelo navegador.

15. **Financeiro.** Ativação continua usando o motor existente. Valor comprometido/a receber aparece após a confirmação; assinatura não cria pagamento, recibo ou receita recebida. A conferência de pagamento permanece separada. Os testes verificam saldo pago zero após assinatura e ativação, além dos recebimentos reais existentes.

16. **Parcerias.** Ações do cliente continuam Conversar/Solicitar orçamento. O profissional vê Conversar/Fazer parceria. A conversa entre profissionais reutiliza `conversations`, `messages`, leitura e notificações por meio de `peer_provider_id`; não cria um falso cliente. `provider_partnerships` continua sendo a fonte de consentimento das parcerias.

17. **Formatadores.** `src/lib/formatters.ts` oferece BRL, decimal, quantidade, percentual, telefone, documento e CEP, reutilizando a validação de cadastro. `phoneE164` normaliza novos salvamentos profissionais, de empresa, cliente e intake para `+55…`; os registros históricos não foram reescritos. Formulários compartilhados usam as máscaras existentes para telefone/documento e os teclados apropriados. Validação de telefone, CPF, nomes pessoais e números foi reforçada nos Server Actions/validação compartilhada. Texto livre e nomes de empresa continuam aceitando números. O display de telefone histórico é tolerante; a validação de novas gravações é estrita.

18. **Design system.** Tokens semânticos de fundo, superfície, texto, borda, sombra, marca e estados estão em `src/styles/tokens.css`. A camada compartilhada aplica contraste aos shells, botões, campos, cards e modais. Rufina e Google Sans Flex foram preservadas. Combinações principais de texto/fundo possuem teste de contraste mínimo 4,5:1. Valores locais de estilos legados não foram indiscriminadamente apagados por substituição global.

19. **Footer.** Foi compactado para aproximadamente 348 px no desktop, mantendo logo de 150 px, slogan, cinco links, divisor, copyright e imagens laterais com fade. Mobile usa logo menor e links em duas colunas. Só há Instagram (`https://www.instagram.com/danizin07._/`) e WhatsApp (`https://wa.me/5518996716753`), confirmados pelo usuário. A landing alterna creme, marrom e verde, conservando hero, busca, geolocalização e conteúdo existentes.

20. **Arquitetura mobile.** `MobilePortalHeader` fornece marca/retorno e menu completo. `MobileQuickGrid` usa links semânticos, foco visível e grid de duas colunas, com cards de pelo menos 120 px. A composição grande é restrita ao breakpoint mobile; não substitui a sidebar no desktop. Os links contextuais redundantes ficam fora do mobile, e seus destinos permanecem no menu completo. Detalhes avançados permanecem recolhíveis e ações de proposta/serviço usam barra inferior onde apropriado. O chat mede a viewport visível em efeito, adapta altura ao teclado e considera safe area.

21. **Cards do cliente.** Planejamento, Explorar, Orçamentos e propostas, Conversas, Notificações, Gastos/contratos, Site do evento e Favoritos. Todos usam destinos existentes; dados privados continuam passando pelas verificações da página/RPC.

22. **Cards profissionais.** Orçamentos, Mensagens, Serviços e eventos, Agenda, Contratos, Financeiro, Perfil, Notificações e Início. Cerimonial inclui planejamento global; locação e categorias compatíveis incluem estoque. A seleção considera o limite de dez atalhos e mantém os demais no menu completo.

23. **Cards do admin.** Empresas, Usuários, Liberações, Configurações, Sites do evento, Clientes, Verificações e Avaliações. Virar card não concede acesso: o challenge administrativo e a barreira adicional de dados sensíveis continuam no servidor.

24. **Fonte única de navegação.** Sidebar profissional e menu/atalhos mobile recebem `getNavigationForRole`; admin usa `adminNavigation`; cliente deriva ambas as apresentações de `portalMenu`. Prioridades são metadados, não outra lista de links/labels. Remover um item da configuração o remove dos atalhos. O SSR e a hidratação preservam o marcador ativo determinístico.

25. **Breakpoints.** A nova navegação entra em até 768 px; acima disso a estrutura de desktop é preservada. Regras anteriores de cards/tabelas continuam a adequação em 700/900/1100 px quando aplicáveis. A auditoria cobre 1920, 1440, 1280, 1024, 768, 430, 390, 375 e 360 px, inclusive emulação de toque. Tabelas comerciais/administrativas já convertidas em listas mobile foram reutilizadas.

26. **Screenshots.** Estão em [audits/macro-evolution](audits/macro-evolution). Incluem landing e footer nas nove larguras; homes de cliente, profissional e admin; menu e página interna do cliente; orçamentos/editor e mensagens profissionais; contrato e chat de atendimento; login/cadastro; dashboards mobile por categoria. `report.json` registra 62 verificações de tela e cinco verificações funcionais, sem erro de console/hidratação. Há 64 screenshots, organizados em [SCREENSHOTS.md](audits/macro-evolution/SCREENSHOTS.md), e um [PDF A4 de teste](audits/macro-evolution/contract-print.pdf). A posição do compositor também foi validada com viewport de teclado simulada. O fluxo no Chrome também assina o contrato pela Server Action real contra o PostgreSQL isolado.

27. **Arquivos alterados.** A lista focal de produção e validação está em `audits/macro-evolution/files.txt`. O estado completo do workspace, incluindo alterações anteriores, está em `git-status.txt`. Não atribua todos os itens desse status exclusivamente a esta entrega.

28. **Migrations completas.** Novos arquivos, para aplicação manual em ordem **somente depois de `202610160003`**:

   - [202610170001 — categorias, serviços, envio atômico e atendimento](../supabase/migrations/202610170001_decpro_category_workflows.sql)
   - [202610170002 — documentos e assinaturas](../supabase/migrations/202610170002_decpro_contract_signatures.sql)
   - [202610170003 — agregados de badges](../supabase/migrations/202610170003_decpro_portal_badges.sql)
   - [202610170004 — conversas profissionais](../supabase/migrations/202610170004_decpro_professional_conversations.sql)
   - [202610170005 — campos em propostas e notificações do fluxo](../supabase/migrations/202610170005_decpro_category_proposals.sql)

   Os arquivos vinculados são o SQL integral. Nenhuma migration anterior foi editada nesta entrega. As novas migrations devem acompanhar o frontend; os RPCs novos são necessários para essas telas.

29. **RLS/grants.** Tabelas novas têm RLS, leitura autenticada limitada por identidade/participação ou configuração segura e nenhum DML direto para browser. Escritas passam por RPCs com `search_path=''`, validação, autorização e limites existentes. Helpers internos e snapshots privados não recebem execução pública. Usuário/tenant alheio, cliente em conversa profissional e assinatura com hash/consentimento inválido são rejeitados nos testes. Nenhuma service role é enviada ao browser.

30. **npm test.** 563 testes passaram, sem falhas; mais 21 testes relacionados passaram após a revisão final. Evidências estão em `audits/macro-evolution/tests.log`. A suíte existente foi mantida. Cenários positivos antigos de contrato agora percorrem assinatura física e revisão reais por um helper de teste; testes negativos novos usam os RPCs diretamente para verificar os bloqueios. Fixtures de renderização foram atualizadas para as novas dependências.

31. **Lint.** Concluído sem erros ou avisos. Evidência em `audits/macro-evolution/lint.log`.

32. **Build.** Concluído com sucesso. Evidência em `audits/macro-evolution/build.log`. Há um aviso preexistente do Next sobre a ausência de métricas de fallback para Google Sans Flex; o fallback automático dessa fonte já está desabilitado na configuração existente. Não é erro de compilação.

33. **Git status e limites da validação.** Consulte `git-status.txt`. Não houve commit/push/deploy/migração remota. A auditoria não substitui teste em aparelho físico nem homologa Supabase Auth/Realtime/Storage gerenciados: esses serviços foram isolados do ambiente de QA. O comportamento remoto deve ser verificado após a aplicação manual das novas migrations, com contas autorizadas. Não foram criadas contas reais nem enviados contatos externos.

## Paleta semântica

| Uso | Cor |
| --- | --- |
| Fundo principal / secundário | `#F8F4ED` / `#EFE7DB` |
| Superfície | `#FFFFFF` |
| Preto premium | `#181512` |
| Marrom escuro / médio | `#4B3023` / `#745039` |
| Dourado / suave | `#B7874E` / `#D2AE77` |
| Verde escuro / médio / suave | `#344537` / `#536A50` / `#E9EEE6` |
| Texto secundário | `#665C51` |
| Borda | `#D8CABB` |

## Matriz gerada da configuração

Core: `services`, `proposals`, `contracts`, `finance`, `calendar`, `partnerships`.

| Categoria / ID | Capabilities adicionais | Campos próprios |
| --- | --- | --- |
| Fotografia / `photographer` | Somente core | 17 |
| Vídeo / `filmmaker` | Somente core | 15 |
| Decoração / `decorator` | inventory, logistics | 16 |
| Floricultura / `florist` | logistics | 17 |
| Buffet / `buffet` | logistics | 25 |
| Espaços / `venue` | logistics | 20 |
| Cerimonial / `ceremonial` | global_planning, logistics | 12 |
| DJ / `dj` | logistics | 18 |
| Banda / `band` | logistics | 17 |
| Maquiagem / `makeup` | Somente core | 12 |
| Cabelo / `hairdressers` | Somente core | 11 |
| Bolos e doces / `sweets` | logistics | 14 |
| Iluminação e estrutura / `lighting` | inventory, logistics | 13 |
| Locação de mobiliário / `furniture_rental` | inventory, logistics | 9 |
| Locação de carros / `car_rental` | inventory, logistics | 9 |
| Cozinheiros / `cooks` | logistics | 8 |
| Bar / `bartender` | logistics | 9 |
| Vestidos e ternos / `formalwear` | inventory | 8 |
| Convites / `invitations` | Somente core | 8 |
| Segurança / `security` | Somente core | 6 |
| Outros / `other` | Somente core | 5 |

**Fotografia:** Duração (horas); Cobertura; Pacote; Making of; Cerimônia; Recepção; Ensaio; Drone; Segundo fotógrafo; Número de profissionais; Álbum; Fotos impressas; Entrega digital; Prazo de entrega; Horas extras; Deslocamento; Shot list.

**Vídeo:** Duração (horas); Cobertura; Pacote; Making of; Cerimônia; Recepção; Ensaio; Drone; Segundo cinegrafista; Número de profissionais; Entrega digital; Prazo de entrega; Horas extras; Deslocamento; Roteiro.

**Decoração:** Espaços; Estilo; Tema; Paleta; Referências; Mobiliário; Estruturas; Painéis; Mesas; Peças; Montagem; Desmontagem; Logística; Transporte; Ambientes; Itens alugados.

**Floricultura:** Buquê; Lapelas; Centros de mesa; Altar; Corredor; Recepção; Instalações; Quantidades; Espécies; Estilo; Paleta; Substituições; Entrega; Montagem; Desmontagem; Recipientes; Transporte.

**Buffet:** Convidados; Adultos; Crianças; Cardápio; Entradas; Pratos; Sobremesas; Bebidas; Bar; Restrições alimentares; Vegetariano; Vegano; Sem glúten; Degustação; Tipo de serviço; Garçons; Bartenders; Cozinha; Louças; Copos; Talheres; Itens incluídos; Valor por pessoa; Deslocamento; Prazo final de convidados.

**Espaços:** Capacidade; Capacidade sentada; Ambientes; Cerimônia; Recepção; Área interna/externa; Estacionamento; Acessibilidade; Cozinha; Mobiliário; Climatização; Gerador; Horários; Montagem; Desmontagem; Regras; Fornecedores; Serviços inclusos; Endereço; Plano B para chuva.

**Cerimonial:** Fornecedores contratados; Fornecedores pendentes; Orçamento global; Cronograma; Checklist; Convidados; Mesas; Responsáveis; Logística; Montagem; Cerimônia; Recepção.

**DJ:** Cerimônia; Recepção; Duração (horas); Músicos; Playlist; Músicas obrigatórias; Músicas proibidas; MC; Som; Microfones; Equipamentos; Iluminação fornecida; Energia; Rider; Montagem; Desmontagem; Horas extras; Deslocamento.

**Banda:** Cerimônia; Recepção; Duração (horas); Músicos; Playlist; Músicas obrigatórias; Músicas proibidas; MC; Som; Microfones; Equipamentos; Energia; Rider; Montagem; Desmontagem; Horas extras; Deslocamento.

**Maquiagem:** Pessoas; Serviços; Maquiagem; Cabelo; Teste; Horário; Duração (horas); Local; Deslocamento; Assistentes; Retoques; Pacote.

**Cabelo:** Pessoas; Serviços; Cabelo; Teste; Horário; Duração (horas); Local; Deslocamento; Assistentes; Retoques; Pacote.

**Bolos e doces:** Convidados; Quantidade; Sabores; Recheios; Tamanho; Andares; Unidades; Estilo; Decoração; Restrições; Degustação; Entrega; Montagem; Refrigeração.

**Iluminação e estrutura:** Ambientes; Iluminação; Som; Palco; Estruturas; Equipamentos; Potência; Energia; Gerador; Mapa técnico; Montagem; Desmontagem; Equipe.

**Locação de mobiliário:** Produto; Quantidade; Entrega; Montagem; Retirada; Caução; Avarias; Devolução; Logística.

**Locação de carros:** Veículo; Quantidade; Motorista; Entrega; Retirada; Caução; Avarias; Devolução; Trajeto.

**Cozinheiros:** Convidados; Cardápio; Restrições alimentares; Cozinha; Equipe; Horário; Valor por pessoa; Deslocamento.

**Bar:** Convidados; Bebidas; Cardápio; Bartenders; Copos; Gelo; Duração (horas); Montagem; Deslocamento.

**Vestidos e ternos:** Peça; Tamanho; Medidas; Prova; Retirada; Devolução; Ajustes; Caução.

**Convites:** Quantidade; Formato; Papel; Estilo; Personalização; Prova; Entrega; Descrição.

**Segurança:** Equipe; Duração (horas); Acessos; Local; Horário; Plano de segurança.

**Outros:** Serviço; Escopo; Quantidade; Duração; Entrega.
