# DecPro — refatoração global responsiva e previews

Validação local em 12/10/2026. Páginas públicas executadas no build de produção Next; áreas privadas renderizadas com componentes reais e adaptadores de leitura/dados sintéticos. Filtros, cards e PortalShell foram hidratados com React instalado. Isso não equivale a login e operações autenticadas no Supabase. /planos sem sessão redireciona ao login; a seleção real de planos também foi auditada com o estado de conta pendente simulado.

1. **Problemas:** Problemas encontrados: composição do login móvel perdia a fotografia; excesso de destinos e abas simultâneos; campos e resumos comprimidos; botões e disclosures pequenos; filtros longos; cards de profissionais horizontais; kanban escondia etapas no celular. A revisão visual também encontrou o Menu da landing parcialmente fora da tela em 430 px e a nova navegação rápida ocupando espaço no chat de tela cheia. Ambos foram corrigidos.

2. **Layouts:** Layouts compartilhados: regras comuns de containers, gutters, formulários, sidebar da área de trabalho, cabeçalhos, disclosures e dialogs em responsive.css; adaptação do PortalShell e do layout independente profissional. Os guards de sessão e acesso foram preservados.

3. **Componentes:** Componentes: ProviderPreviewSection, ProviderPhoto, ProviderFilters, ProviderCard, ExpenseSummary, FeaturedProviders, Recommendations, Planner, PublicProviderCard e navegação profissional. O wizard usa o mesmo preview reutilizável.

4. **Design system:** Design system: mantidos #F8F6F2, #FFFFFF, #252525, #73706B, #A88455, #E8E3DC e #272522, Rufina nos títulos e Google Sans Flex na interface. Adicionados gutters/espaçamentos fluidos, proporção de imagem e padrões de interação compartilhados. Operação/crescimento usam os tokens oficiais; tema da barra do navegador/PWA alinhado. Cores personalizadas do site de cada evento continuam sendo respeitadas.

5. **Login:** /entrar: foto compacta acima do formulário no celular, títulos legíveis, espaçamento reorganizado, criar conta após o formulário, campos de 16 px e ações de toque maiores. Removido o espaço vazio que empurrava o formulário e corrigido o espaçamento entre palavras da headline quando as quebras de linha desaparecem.

6. **Identidade mobile:** Identidade do login móvel: fotografia editorial real, logo, headline em Rufina, overlay e champagne preservados. A foto tem 190–250 px normalmente e 170 px em telas baixas; o formulário continua próximo ao banner.

7. **Cadastro:** /cadastro: AuthShell mantém um banner editorial compacto; formulários ficam em uma coluna em telas menores, com labels e campos legíveis, largura integral e CTA confortável. As regras e ações de cadastro existentes não foram alteradas.

8. **Landing:** Landing: preservados headline, mockup, imagens, CTA e footer. Header ajustado em telas estreitas: o acesso Entrar permanece no menu; Menu e Criar minha conta cabem na viewport. Previews públicos usam dois cards com Ver mais.

9. **Portal cliente:** Portal cliente: no celular, quatro atalhos principais — Início, Explorar, Planejamento e Conversas — e demais destinos no menu. A mesma função central de rota ativa e a proteção de hidratação são usadas em todas as navegações.

10. **Home:** Home cliente: continua sendo dashboard com saudação, evento, próximos passos, conversas e vencimentos. Orçamento restante é o resumo móvel; os demais valores estão em Ver detalhes. Não foi convertido em catálogo.

11. **Explorar:** Explorar: preservados busca/região e catálogo dinâmico; recomendações abaixo dele usam no máximo dois cards. Ver mais profissionais abre a listagem completa existente em /cliente/explorar?tab=profissionais, com paginação.

12. **Categorias:** Categorias: continuam vindo de provider_categories, sem lista de categorias hardcoded. Preservados slugs, filtros, ícones e grid adaptável existente: mais colunas em desktop, duas em tablet e uma nas telas estreitas.

13. **Áreas com preview:** Previews de dois profissionais: landing, recomendações gerais de Explorar e sugestões no wizard de Novo Evento. Listagens completas de categoria, favoritos e marketplace continuam paginadas; não são previews e não foram truncadas.

14. **Componente genérico:** Componente reutilizável: ProviderPreviewSection recebe dados e renderCard, preserva a ordem, aplica proteção de máximo dois itens, estado vazio e Ver mais. ProviderPhoto padroniza proporção e fallback de imagem.

15. **Limite no servidor:** LIMIT 2: a landing envia .limit(2) ao PostgREST. Nos rankings da cliente e do wizard, os RPCs existentes devolvem JSON com página fixa de até 12 registros e não possuem parâmetro de tamanho. Sem mudar Supabase, a aplicação corta para dois no servidor Next, antes de enviar HTML/resposta ao cliente. Portanto, NÃO há LIMIT 2 no banco nesses dois RPCs; há resposta de preview limitada a dois no servidor da aplicação. Não foi introduzida consulta ilimitada nem troca do ranking.

16. **Ver mais:** Ver mais: links de marketplace/categoria mantêm região, data e orçamento; a listagem completa tem as páginas existentes. No wizard, Ver mais expande a lista paginada no próprio fluxo, mantendo seleção e rascunho. Navegação da categoria, refresh, voltar e avançar foram exercitados com o componente real e adaptadores de teste.

17. **Cardinalidade:** 0/1/2/+2 profissionais: zero mostra mensagem apropriada; um mostra um card; dois mostram os dois; cem recebidos pelo cenário de apresentação mostram somente os dois primeiros. Ver mais segue disponível. Os quatro casos foram hidratados nas oito larguras, totalizando 32 combinações.

18. **Marketplace:** Marketplace: cards verticais com foto/placeholder 3:2, nome, empresa/categoria, cidade, fatos reais, preço informado ou Valor sob consulta e CTA Ver perfil. Comparação continua disponível como ação secundária. Fotos inválidas viram placeholder de marca; não são inventadas notas, verificações ou disponibilidade.

19. **Filtros:** Filtros móveis: dialog nativo com Apply/Limpar em português, fechamento por botão ou Escape, foco contido, área de rolagem e campos em uma coluna. Todos os filtros anteriores continuam disponíveis. Aplicar mantém data e orçamento; Limpar retorna à busca padrão. Desktop mantém formulário visível.

20. **Conversas:** Conversas: nomes longos podem quebrar sem comprimir a interface. Conversa móvel aberta ocupa 100dvh e mantém Voltar; header geral e atalhos ficam fora desse modo. O compositor foi verificado dentro da viewport em 430/390/375/360 px, com alturas 800 e 420 px.

21. **Planejamento:** Planejamento: quatro abas móveis prioritárias e as demais em Mais etapas; abas completas permanecem no desktop. Preservados tarefas, timeline, cronograma, responsáveis, comentários e anexos. Extras usam disclosures; campos e ações seguem o padrão de toque.

22. **Convidados/mesas:** Convidados/mesas: preservados busca, RSVP, mesa, grupos e ações existentes em cards/disclosures; navegação principal menos densa e formulários em uma coluna. Sem criar RSVP paralelo nem alterar regras de capacidade.

23. **Profissional:** Portal profissional: header com marca e navegação existente no desktop; menu expansível e scrollável no celular/tablet. Todas as funções e logout continuam acessíveis. Dashboard, coleções e wizard usam os padrões compartilhados da área de trabalho.

24. **CRM:** CRM/kanban: todas as etapas continuam presentes. No celular, colunas têm largura legível, rolagem horizontal intencional e snap; não há filtro de uma etapa escondendo as demais. Métricas, formulários e propostas são reorganizados; tabelas viram registros verticais onde já havia esse padrão.

25. **Acervo/operação:** Acervo/operação/QR: palette oficial, ações grandes e agrupadas, grids de uma coluna e câmera em área 4:3 adequada à viewport. Mantidos localizar por identificador, separar, carregar, retornar e dano. Validação de layout e testes de operações realizados; câmera/decodificação em aparelho físico não foram exercitadas.

26. **Admin:** Admin: busca/filtros, botões, KPIs, menus e popups ajustados para largura e altura disponíveis. Registros em cards no celular; tabelas tradicionais no desktop. Pagamento, bloqueio/liberação, convites e guards administrativos permanecem existentes.

27. **Site público:** Site público do evento: títulos fluidos, nomes/hero legíveis, capas com proporção móvel, navegação que quebra linhas, CTAs de localização maiores, galeria proporcional e formulário RSVP acessível. História, countdown, local, programação, galeria, RSVP e FAQ foram renderizados nos cenários reais com dados sintéticos; os quatro temas existentes foram incluídos.

28. **Sidebars:** Sidebars: tradicional em desktop; trilho compacto da cliente em tablet; menu da área de trabalho abaixo de 900 px; menu e quatro atalhos da cliente abaixo de 700 px. Menus têm rolagem em baixa altura e safe-area, mantendo destinos secundários.

29. **Headers:** Headers: marca/título, notificação, perfil e menu se reorganizam; textos longos podem quebrar. Localização continua utilizável. Em conversa móvel aberta, permanece o header da própria conversa para preservar espaço e acesso ao compositor.

30. **Tabelas:** Tabelas: desktop preservado; mobile usa o padrão de registros/cards já existente nas coleções, CRM e admin, com bordas e ações confortáveis. Scroll horizontal é intencional no kanban; não foi usado overflow hidden global para mascarar problemas.

31. **Modais:** Modais: max-height relativo a 100dvh, rolagem interna, padding responsivo e largura móvel quase integral. Dialog de filtros usa semântica nativa e foco/Escape; popups do admin têm limites da viewport.

32. **Formulários:** Formulários: campos em uma coluna quando o espaço é reduzido, inputs de 16 px no celular e sem min-width excessivo. Botões e summaries com mínimo de 44 px; controles importantes maiores. Preservadas validações, ações e campos existentes.

33. **1440:** 1440 px: 91 telas/cenários verificados, sem overflow de página, controles fora da tela, títulos cortados ou nesting inválido nos critérios automatizados. Previews em duas colunas; composição desktop/tablet/mobile conforme a largura.

34. **1280:** 1280 px: 91 telas/cenários verificados, sem overflow de página, controles fora da tela, títulos cortados ou nesting inválido nos critérios automatizados. Previews em duas colunas; composição desktop/tablet/mobile conforme a largura.

35. **1024:** 1024 px: 91 telas/cenários verificados, sem overflow de página, controles fora da tela, títulos cortados ou nesting inválido nos critérios automatizados. Previews em duas colunas; composição desktop/tablet/mobile conforme a largura.

36. **768:** 768 px: 91 telas/cenários verificados, sem overflow de página, controles fora da tela, títulos cortados ou nesting inválido nos critérios automatizados. Previews em duas colunas; composição desktop/tablet/mobile conforme a largura.

37. **430:** 430 px: 91 telas/cenários verificados, sem overflow de página, controles fora da tela, títulos cortados ou nesting inválido nos critérios automatizados. Previews em uma coluna; composição desktop/tablet/mobile conforme a largura.

38. **390:** 390 px: 91 telas/cenários verificados, sem overflow de página, controles fora da tela, títulos cortados ou nesting inválido nos critérios automatizados. Previews em uma coluna; composição desktop/tablet/mobile conforme a largura.

39. **375:** 375 px: 91 telas/cenários verificados, sem overflow de página, controles fora da tela, títulos cortados ou nesting inválido nos critérios automatizados. Previews em uma coluna; composição desktop/tablet/mobile conforme a largura.

40. **360:** 360 px: 91 telas/cenários verificados, sem overflow de página, controles fora da tela, títulos cortados ou nesting inválido nos critérios automatizados. Previews em uma coluna; composição desktop/tablet/mobile conforme a largura.

41. **Limitações:** Problemas/limites restantes: nenhum problema responsivo nos cenários cobertos. O SQL dos RPCs de ranking ainda limita a 12, conforme item 15. Jornadas autenticadas completas com dados reais, câmera física, Safari/iOS e teclado virtual físico não foram validados; a altura de 420 px é uma aproximação do espaço reduzido pelo teclado. Métricas locais não comprovam Core Web Vitals em produção.

42. **Evidências:** Evidências: 728 verificações em 91 vistas nas oito larguras; 64 verificações interativas adicionais; 138 PNGs. Inspeção visual de capturas de login, landing, Home, Explorar, cards, planejamento, kanban, inventário, scanner, admin, planos, site/RSVP, dashboard tablet e chat hidratado. Galeria e JSON vinculados abaixo. Rodada final incremental revisitou landing, planos e chat e repetiu interações, mantendo resultados anteriores de áreas sem novas alterações.

43. **Testes:** Testes totais: npm test — 418 aprovados, 0 falhas, 0 ignorados. Incluídos oito testes de preview sobre cardinalidade, link/contexto, ranking e limite no servidor da aplicação, LIMIT real da landing e fatos não fabricados. Testes existentes preservados.

44. **Hydration:** Hydration: 19 rotas e 74 verificações, 0 warnings. Controle negativo reproduziu o erro original de aria-current. Servidor e primeiro render seguem determinísticos; rotas ativas, região, navegação interna, refresh/F5, back, timezone e chat testados. Sem suppressHydrationWarning.

45. **Lint:** Lint: npm run lint aprovado, sem erros ou warnings.

46. **Build:** Build: npm run build aprovado, incluindo TypeScript e geração das rotas. Continua o aviso do Next sobre metadados de fallback de Google Sans Flex; não impediu o build e a fonte oficial foi mantida.

47. **Banco/deploy:** Banco/deploy: nenhuma migration criada ou alterada, nenhuma alteração de schema ou Supabase e nenhum deploy. Fixtures de banco dos testes são locais/isoladas. Sem bibliotecas novas para layout.

48. **Arquivos:** Arquivos principais desta entrega: lista abaixo. Mudanças preexistentes no workspace foram preservadas; a lista identifica o trabalho desta refatoração.

- [src/styles/responsive.css](../src/styles/responsive.css)
- [src/app/globals.css](../src/app/globals.css)
- [src/app/layout.tsx](../src/app/layout.tsx)
- [src/app/manifest.ts](../src/app/manifest.ts)
- [src/components/ui/provider-preview-section.tsx](../src/components/ui/provider-preview-section.tsx)
- [src/components/ui/provider-photo.tsx](../src/components/ui/provider-photo.tsx)
- [src/lib/marketplace/provider-preview.ts](../src/lib/marketplace/provider-preview.ts)
- [src/lib/marketplace/data.ts](../src/lib/marketplace/data.ts)
- [src/components/marketplace/provider-filters.tsx](../src/components/marketplace/provider-filters.tsx)
- [src/components/marketplace/providers.tsx](../src/components/marketplace/providers.tsx)
- [src/components/marketplace/portal-shell.tsx](../src/components/marketplace/portal-shell.tsx)
- [src/components/marketplace/portal.module.css](../src/components/marketplace/portal.module.css)
- [src/components/marketplace/contracts.tsx](../src/components/marketplace/contracts.tsx)
- [src/app/cliente/explorar/page.tsx](../src/app/cliente/explorar/page.tsx)
- [src/app/profissional/layout.tsx](../src/app/profissional/layout.tsx)
- [src/app/entrar/page.tsx](../src/app/entrar/page.tsx)
- [src/app/entrar/login.module.css](../src/app/entrar/login.module.css)
- [src/app/cadastro/signup.module.css](../src/app/cadastro/signup.module.css)
- [src/app/landing.module.css](../src/app/landing.module.css)
- [src/components/landing/featured-providers.tsx](../src/components/landing/featured-providers.tsx)
- [src/app/eventos/novo/actions.ts](../src/app/eventos/novo/actions.ts)
- [src/components/events/event-wizard.tsx](../src/components/events/event-wizard.tsx)
- [src/components/events/recommendations.tsx](../src/components/events/recommendations.tsx)
- [src/components/planning/planner.tsx](../src/components/planning/planner.tsx)
- [src/components/planning/planning.module.css](../src/components/planning/planning.module.css)
- [src/components/commercial/commercial.module.css](../src/components/commercial/commercial.module.css)
- [src/components/operations/operations.module.css](../src/components/operations/operations.module.css)
- [src/components/growth/growth.module.css](../src/components/growth/growth.module.css)
- [src/components/growth/public-provider.tsx](../src/components/growth/public-provider.tsx)
- [src/components/admin/admin.module.css](../src/components/admin/admin.module.css)
- [src/components/event-sites/site.module.css](../src/components/event-sites/site.module.css)
- [scripts/audit-global-responsive.mjs](../scripts/audit-global-responsive.mjs)
- [scripts/responsive-interactive-fixture.mjs](../scripts/responsive-interactive-fixture.mjs)
- [scripts/client-portal-preview.mjs](../scripts/client-portal-preview.mjs)
- [scripts/audit-portal-hydration.mjs](../scripts/audit-portal-hydration.mjs)
- [scripts/portal-hydration-fixture.mjs](../scripts/portal-hydration-fixture.mjs)
- [tests/provider-preview.test.mjs](../tests/provider-preview.test.mjs)

[Galeria de 138 capturas](audits/global-responsive/index.html) · [Resultados estruturados](audits/global-responsive/report.json) · [Hydration](audits/portal-hydration/browser.json) · [Suíte](audits/global-responsive-tests.log) · [Lint](audits/global-responsive-lint.log) · [Build](audits/global-responsive-build.log).

Performance: sem dependências de layout novas; previews com dois itens antes de chegar ao cliente, imagens de providers via miniaturas WebP existentes de até 640 px, loading lazy e aspect-ratio para reservar espaço. Imagens editoriais existentes têm aproximadamente 125/160 KiB. next/font mantém as famílias oficiais e swap.

Amostras em 390 px no servidor local, sem throttle, com cache aquecido nos acessos posteriores e proxy de auditoria sem compressão. LCP/CLS observados apenas no carregamento inicial, não métricas de campo nem comparação antes/depois. Bytes são os recursos da página no ambiente local, não o bundle total nem o tamanho gzip da produção:

| Página | LCP observado | CLS observado | JS local | Imagens locais |
| --- | --- | --- | --- | --- |
| login | 112 ms | 0.0000 | 489 KiB | 183 KiB |
| signup | 120 ms | 0.0000 | 485 KiB | 183 KiB |
| signup_client | 128 ms | 0.0000 | 486 KiB | 183 KiB |
| signup_staff | 84 ms | 0.0000 | 486 KiB | 23 KiB |
| landing | 124 ms | 0.0000 | 486 KiB | 77 KiB |

O teclado virtual físico e a captura de câmera exigem uma validação posterior em dispositivo real. A presente entrega verifica layouts e lógica existente sem publicar ou alterar o backend.
