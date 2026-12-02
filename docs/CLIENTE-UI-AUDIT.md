Correção visual e estrutural do portal da cliente — 12/10/2026

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

A Home foi separada da descoberta do marketplace. O Explorar usa um catálogo dinâmico e cards responsivos com estilos próprios. Não houve deploy, alteração de migrations ou escrita no Supabase remoto.

As capturas são de Chrome real, usando as páginas/componentes React do projeto e o CSS/fontes compilados pelo Next. Os dados e os adapters de autenticação são sintéticos e somente de leitura. Não houve uma sessão autenticada de cliente no Supabase para esta auditoria. A galeria mostra o render inicial do servidor, que intencionalmente ainda não marca o item ativo; a hidratação e o item ativo foram validados separadamente com React DOM no navegador.

[Galeria das capturas](audits/client-portal/index.html) · [Medições de layout](audits/client-portal/responsive.json) · [Hidratação e navegação](audits/portal-hydration/browser.json)

1. **Por que parecia estreito/cru:** não encontrei ausência do import, classe inexistente ou `max-width: 300px` no código disponível. Encontrei um defeito reproduzível no PWA: ele registrava o service worker também em desenvolvimento e servia `/_next/static/` pelo cache antes da rede. URLs de chunks reutilizadas podiam entregar CSS/JS anterior ao HTML atual. O teste de controle conserva a versão antiga na mesma URL; a versão corrigida entrega o conteúdo atualizado. Esse mecanismo é compatível com o relato, mas não tive acesso ao cache da sessão original para atribuí-lo definitivamente àquela ocorrência.
2. **Arquivos responsáveis:** `public/sw.js` e `src/components/growth/pwa.tsx` causavam o cache obsoleto. O worker agora consulta a rede primeiro para chunks, mantendo fallback offline. Desenvolvimento remove apenas o worker/caches próprios do DecPro. `category-discovery.tsx` usa `category-discovery.module.css` dedicado; as antigas regras de categorias foram retiradas de `portal.module.css`. A busca flex e os dois cards em 360 px eram inadequados à legibilidade, mesmo com os estilos presentes.
3. **Removido da Home:** descoberta/busca de categorias, categorias em destaque, recomendações e grids de profissionais/favoritos. A Home também deixou de fazer as leituras correspondentes.
4. **Nova Home:** saudação, resumo do evento, cinco valores do orçamento, planejamento/progresso e próximos passos, vencimentos e conversas recentes. Há um único CTA de conteúdo “Explorar fornecedores”. Os dados continuam vindo das consultas/RPCs existentes.
5. **Cabeçalho do Explorar:** introdução, título Rufina e texto de apoio, com hierarquia e margens consistentes.
6. **Busca:** formulário GET com ícone, label, texto curto, cidade, UF e botão. Desktop usa uma linha; notebook/tablet usa duas; mobile separa busca, localização e botão. A ordem visual acompanha a ordem de teclado. Aliases/acento continuam funcionando e a região acompanha os links.
7. **Grid:** 4 colunas em 1440/1280, 3 em 1024, 2 em 768 e 1 em 390/360. Acima de 1600 permite 5. O grid ocupa a largura útil depois da sidebar e mantém cards de tamanho legível.
8. **Card:** `CategoryCard` reutilizável, alimentado pelos dados da categoria, com link real, nome, descrição existente quando disponível, ícone/fallback, CTA, foco visível e hover suave. Movimento reduzido é respeitado.
9. **Quantidade:** 21 categorias ativas no catálogo das migrations locais, incluindo Outros. A quantidade do ambiente remoto não foi consultada.
10. **Carregamento dinâmico:** `loadCategories` existente carrega o catálogo em lote. Nome de exibição, slug, ícone, descrição e estado ativo vêm do banco. Não há lista/descrições paralelas, nem consultas de providers por card. Um teste insere uma categoria extra nos dados do componente e verifica seu aparecimento automático.
11. **Profissionais:** seção separada por borda e respiro, com título, filtros e listagem server-side preservados. Região sem resultados recebe “Ainda não encontramos profissionais nessa região” e orientação para mudar os filtros/localização.
12. **Header:** grid consistente para notificações, região, usuário e sair. Ícone de notificações, nome com limite visual e layout em duas linhas quando necessário. Mobile mantém controles acessíveis sem consumir metade da tela.
13. **Sidebar:** menu genérico preservado. Desktop completa, notebook/tablet compacta com títulos acessíveis nos links, mobile recolhível. Logo acompanha o tamanho compacto; o menu mantém scroll próprio em altura baixa. Não foram reintroduzidas categorias individuais.
14. **Páginas auditadas:** `/cliente`, `/cliente/explorar`, categoria `/cliente/explorar/fotografos`, conversas, planejamento, gastos, favoritos, configurações, `/cliente/assistente`, sites, propostas e privacidade; mais estado de Explore sem resultados. A rota existente de Assist é `/cliente/assistente`.
15. **Problemas encontrados:** categorias comprimidas no mobile; busca disputando espaço; cabeçalho desalinhado; centavos quebrando em linhas separadas; logo cortado na sidebar compacta por largura interna fixa; títulos sem estilo em Sites/Propostas; padding duplicado em Assist/Privacidade; estilos de cores divergentes nesses dois módulos.
16. **Correções:** módulos próprios para dashboard/categorias; dimensões e breakpoints adequados; orçamento em uma coluna no mobile sem quebra interna dos valores; logo dimensionado pelo container; `PortalHeading` em Sites/Propostas; containers internos aproveitando a área disponível; tokens oficiais nos módulos de Assist/Privacidade. Foram preservadas as consultas e as permissões existentes.
17. **Seis larguras:** 78 combinações de página e largura passaram, com verificação de overflow da página/sidebar, títulos cortados, dimensões dos cards, fontes, cores, tamanho da busca e HTML interativo. Inspecionadas visualmente as capturas da Home/Explore em todas as seis larguras, além de seções inferiores e demais páginas em 360 px. Menu desktop/mobile também verificado com altura de 500 px.
18. **Testes:** `npm test` passou com 410 testes, sem falhas/skip. Foram adicionados 6 testes de conteúdo/catálogo/UI e 4 de PWA/cache. Mantida toda a suíte anterior. A auditoria Chrome também validou formulário GET com “SALÃO” + Assis/SP, Tab, foco visível e Enter para abrir uma categoria.
19. **Hidratação:** 19 rotas e 62 verificações com URL direta, refresh, menus desktop/mobile, subrotas e voltar. Zero warnings. O controle negativo reproduz a divergência de `aria-current`. Preservados `usePortalLocation` e o snapshot determinístico; nenhum `suppressHydrationWarning` foi acrescentado.
20. **Lint:** `npm run lint` passou, sem erros ou warnings.
21. **Build:** `npm run build` passou. Persiste o aviso anterior de que Next não encontrou valores para gerar a fonte de fallback de Google Sans Flex. As fontes reais e os tokens foram conferidos na auditoria visual.
22. **Migration:** nenhuma necessária ou alterada. O schema já oferece descrição/ícone do catálogo. Nada foi aplicado remotamente.

| Largura | Colunas de categorias | Largura aproximada de cada card | Navegação |
| --- | ---: | ---: | --- |
| 1440 | 4 | 259 px | Sidebar completa |
| 1280 | 4 | 222 px | Sidebar completa |
| 1024 | 3 | 284 px | Sidebar compacta |
| 768 | 2 | 305 px | Sidebar compacta |
| 390 | 1 | 358 px | Menu recolhível |
| 360 | 1 | 328 px | Menu recolhível |

Para reproduzir as capturas, após `npm run build`, iniciar uma instância local em porta livre e executar `node scripts/audit-client-portal-ui.mjs` com `AUDIT_ORIGIN` apontando para ela (padrão `http://127.0.0.1:3110`). O script usa um perfil isolado do Chrome. `node scripts/audit-portal-hydration.mjs` executa a regressão de hidratação sem depender de sessão remota.
