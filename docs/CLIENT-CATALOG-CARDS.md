# DecPro — cards compactos do portal da cliente

Implementação de frontend concluída em 12/10/2026. Branding, fontes Rufina e Google Sans Flex e paleta oficial preservados.

Categorias agora usam ícones compactos, títulos com até duas linhas, descrição opcional e CTA discreto. A descrição é omitida no celular para reduzir a altura; o nome completo continua no DOM, no rótulo acessível do link e no atributo title. Todas as categorias ativas continuam vindo do catálogo existente, incluindo novas categorias administradas, com suas rotas e filtros de região preservados.

Profissionais usam uma única identidade visual principal (empresa ou nome), foto de capa com fallback para avatar ou marca, categoria/região abreviadas, preço real e notas/selos somente quando fornecidos pelos dados. Fotos usam aspect-ratio e object-fit: cover. O perfil tem uma ação de 44 px; comparação e explicação da recomendação permanecem disponíveis no disclosure “Mais opções”. Nomes completos e significado dos selos permanecem acessíveis. Cards longos ficam contidos dentro de sua própria borda, sem esconder overflow da página.

A Home já estava separada do catálogo: essa separação foi preservada, com menos padding/gap e fatos do evento em duas colunas móveis. Não foram adicionadas consultas do marketplace nem um catálogo completo ao Início. Resumos financeiros, tarefas e formulários mantêm a largura adequada à leitura. O catálogo completo continua em Explorar; previews de profissionais usam a variante compact e no máximo dois itens, com Ver mais para a listagem e contexto de região/data/orçamento preservado. O limite existente de renderização e o corte dos dados no servidor da aplicação continuam válidos; nenhuma consulta SQL/RPC foi alterada.

Arquivos de frontend alterados:

| Arquivo | Alteração |
| --- | --- |
| src/components/marketplace/category-discovery.tsx | Nome completo disponível no título do card |
| src/components/marketplace/category-discovery.module.css | Grade de 2–5 colunas, cards de categoria compactos e clamp |
| src/components/marketplace/providers.tsx | Composição de catálogo, avatar como fallback, prova real, ações e preview compact |
| src/components/marketplace/portal.module.css | Grid de profissionais, foto, metadados, selos, preço e opções responsivas |
| src/components/marketplace/dashboard.module.css | Home com cards e fatos do evento mais compactos |
| src/components/ui/provider-preview-section.tsx | Variante compact reutilizável; limite de dois itens preservado |
| src/styles/responsive.css | Grid móvel compact e padding correto do logo no placeholder |

Arquivos de testes e evidências alterados/adicionados:

- tests/provider-preview.test.mjs: dois testes adicionais de identidade, fallback de avatar, prova, contexto e limite do preview. Nenhum teste existente removido.
- scripts/client-portal-preview.mjs: dados sintéticos opcionais para fotos e casos longos.
- scripts/responsive-interactive-fixture.mjs: hidratação da variante compact real.
- scripts/audit-client-catalog.mjs: auditoria nova nas oito larguras, com cards longos, preços altos, selos, fotos e interações.
- scripts/audit-client-portal-ui.mjs e scripts/audit-global-responsive.mjs: expectativas atualizadas para o novo grid e clamp intencional.
- Este relatório e docs/audits/client-catalog/: medições, galeria e 66 capturas.

Larguras verificadas com os componentes reais e CSS compilado:

| Largura | Categorias | Listagem de profissionais | Preview | Altura de categoria |
| --- | --- | --- | --- | --- |
| 360 | 2 | 2 | 2 | 156 px |
| 375 | 2 | 2 | 2 | 156 px |
| 390 | 2 | 2 | 2 | 156 px |
| 412 | 2 | 2 | 2 | 156 px |
| 768 | 2 | 2 | 2 | 176 px |
| 1024 | 3 | 3 | 2 | 176 px |
| 1280 | 4 | 3 | 2 | 176 px |
| 1440 | 5 | 4 | 2 | 176 px |

Sem overflow horizontal nas 120 verificações visuais. Também foram verificadas as bordas internas dos cards, textos longos, HTML sem links/botões aninhados, fontes e cores. As 62 verificações de interação incluem busca e manutenção de região, navegação por teclado, menu em viewport baixo, filtros móveis com foco/Escape/aplicar/limpar, comparação, previews com 0/1/2/100 entradas, fallback de foto quebrada, Ver mais, refresh e histórico voltar/avançar.

Páginas verificadas: /cliente, /cliente/explorar, /cliente/explorar?tab=profissionais, /cliente/explorar/fotografos (incluindo 12 cards longos), /cliente/favoritos, /cliente/conversas, /cliente/planejamento, /cliente/gastos, /cliente/configuracoes, /cliente/assistente, /cliente/sites, /cliente/propostas, /cliente/privacidade e estados vazios. O componente de categoria também atende às demais rotas /cliente/explorar/<categoria> e aos aliases existentes /cliente/<categoria>.

Validação concluída:

- npm run lint: código 0.
- npm run build: código 0, TypeScript e páginas compilados. Permanece o aviso pré-existente de fallback de Google Sans Flex; as fontes oficiais carregam na auditoria.
- npm test: 420 testes aprovados, zero falhas; 418 existentes mais dois novos.
- Testes relacionados repetidos após os ajustes: 28 aprovados, zero falhas.
- Navegação/hydration: 19 rotas, 74 verificações, zero avisos. Não foi alterado PortalShell nem introduzido suppressHydrationWarning.

As páginas privadas foram renderizadas com adaptadores de dados sintéticos e componentes reais, usando CSS/fontes do build de produção. O teste interativo usa React 19 hydrateRoot e adaptadores locais de Next routing; não usa contas autenticadas nem altera registros remotos. Não houve deploy nem alterações em banco ou migrations.

[Evidências visuais](audits/client-catalog/index.html) · [Medições](audits/client-catalog/responsive.json) · [Validação](audits/client-catalog/validation.json)
