# Landing DecPro — revisão editorial

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Implementação na landing Next.js existente. Sem commit, push, deploy, alteração de ambiente, Auth, regras de negócio, API/RPC, banco, RLS ou aplicação de migrations no Supabase. Os testes existentes usam seu PostgreSQL efêmero local; nenhum Supabase real foi alterado.

1. **Arquivos analisados:** `src/app/page.tsx`, `src/app/landing.module.css`, componentes `header`, `menu`, `sections`, `search`, `search-results`, `resource-search`, `catalog`, `catalog-data`, `client-resources`, `continuation`, `dashboard-preview` e `footer`; `src/lib/landing-destination.ts`, fontes do layout e tokens existentes; assets em `public/images`/`public/branding`; testes e auditoria anteriores. Consultados também os guias locais de CSS e imagens do Next instalado. As três referências visuais e os arquivos de Desktop `index.html`, `styles.css`, `config.json`, `README.txt` e `app.js` foram usados para entender composição/medidas. O JavaScript demonstrativo, as rotas fictícias e as fontes adicionais do protótipo não foram importados.

2. **Arquivos alterados:** `src/app/page.tsx`, `src/app/landing.module.css`; `src/components/landing/sections.tsx`, `continuation.tsx`, `continuation.module.css`, `client-resources.tsx`, `client-resources.module.css`, `footer.tsx`, `footer.module.css`; três testes de landing (`landing-reference`, `landing-continuation`, `landing-resources-footer`). Adicionados componentes/estilos descritos abaixo, `scripts/audit-landing-editorial.mjs`, este relatório e evidências em `docs/audits/landing-editorial*`.

3. **Componentes criados:** `LandingFeatureStrip`, `LandingProfessionals`, `LandingClosing`, em `editorial.tsx`, com CSS Module próprio. `EventJourneys` e `Differentials` receberam a nova composição editorial e são reexportados pelo módulo anterior para preservar os contratos existentes. Categorias/inspirações usam disclosures HTML nativos com o destino da âncora dentro do conteúdo. As âncoras do header/footer abrem seu conteúdo sem depender da hidratação, sem listeners globais nem helper client adicional. O HTML inicial é determinístico; não há suppressHydrationWarning.

4. **Componentes removidos:** o antigo `dashboard-preview.tsx`, sem consumidores, foi removido. Não foi usado seu conjunto de métricas fictícias. As implementações anteriores de jornadas de 16 passos, diferenciais em grandes cards e CTA escuro foram substituídas, sem manter duas versões renderizadas. CSS antigo sem referências foi removido dos módulos da landing; nenhuma classe global compartilhada foi apagada.

5. **Hero mantido:** header/logo, menus, Entrar/Criar conta, fotografia `hero-bride.webp`, composição esquerda/direita, H1, descrição, formulário real, categorias, dois CTAs e link de profissionais verificados. A alteração mobile do detalhe decorativo mantém o desenho dentro do container. Nenhuma fotografia do hero foi substituída. Metadata e H1 foram preservados.

6. **Para clientes:** reaproveitado `ClientResources` com o mesmo `ResourceSearch`, categoria/cidade/UF, validação, login com intenção preservada e fallback GET `/buscar`. Mantidos imagens, “Inspire-se” e CTA existentes. A faixa de seis ferramentas foi posicionada no topo e desligada somente nesta instância do bloco de clientes, evitando duplicação. As folhas são discretas e permanecem dentro da seção.

7. **Ordem final:** Header/Hero → Recursos/ecossistema → Para profissionais → Como funciona → Por que DecPro → Para clientes → Começa aqui → Footer. A auditoria confere a ordem real do DOM e que o bloco de clientes tem `comecar` como irmão imediatamente seguinte. Categorias e inspirações continuam disponíveis em disclosures discretos na seção de ecossistema, com seus conteúdos, fotos e destinos existentes.

8. **Busca e CTAs reais:** preservados `LandingSearch`, `LocationCategory`, `ResourceSearch`, catálogo e resultados públicos existentes. Categoria e cidade/UF continuam chegando ao destino correto; no visitante a intenção sobrevive ao login. Portfólio, Convidados, Mesas, Site do evento, Gastos e Assist mantêm os fluxos reais. “Conhecer recursos” usa `/cadastro/decoradora`; “Começar agora” usa `/cadastro`; CTAs originais do hero seguem inalterados. Footer mantém os cinco destinos internos e somente Instagram/WhatsApp já confirmados no projeto. Nenhum toast “Busca preparada”, cadastro fake, painel operacional falso ou botão sem ação foi criado.

9. **Regras de negócio:** nenhuma alteração. Não foram modificados Auth, Supabase, APIs/RPCs, publicação/ranking, permissões, regiões, assinatura, financeiro, dados, migrations ou `.env`. A imagem de apresentação profissional reutiliza `/images/landing-studio.webp` e tem legenda/alt de ilustração; não representa profissionais ou números retornados do marketplace. Nenhuma nova imagem foi baixada ou duplicada. As fontes existentes foram reutilizadas. Cores novas foram centralizadas no escopo da landing, incluindo o tom do novo CTA para contraste adequado.

10. **Lint:** aprovado, sem erros/avisos. Log: `audits/landing-editorial-lint.log`.

11. **Testes:** suíte completa com **668 aprovados, zero falhas**, incluindo os **21 testes relacionados à landing**. Os testes existentes foram preservados e suas expectativas visuais atualizadas para três etapas/ordem nova. Validações de busca, catálogo real, autorização, intenção de login, HTML determinístico e ausência de métricas fictícias continuam cobertas. Logs: `audits/landing-editorial-tests.log` e `audits/landing-editorial-related-tests.log`.

12. **Build:** aprovado. Log: `audits/landing-editorial-build.log`. A primeira tentativa no sandbox não conseguiu baixar as fontes existentes; a execução autorizada concluiu sem trocar fontes ou adicionar configuração.

13. **Revisão responsiva:** produção Next + Chrome, em 1920, 1440, 1280, 1024, 768, 430, 390, 375 e 360 px: **9 viewports, 10 verificações funcionais, zero erros de console/hidratação**. Recursos passam a duas colunas; profissionais ficam com texto antes da imagem; etapas empilham; benefícios viram linhas leves; clientes têm texto, formulário e fotos reorganizados; footer se recompõe verticalmente. Auditoria verifica viewport, ordem/H1, imagens carregadas, controles de pelo menos 44 px, ausência de overflow/HTML inválido/âncoras ausentes, funcionamento dos links e busca. Não foi usado `overflow-x:hidden` para ocultar defeito de layout. Somente recortes das fotografias usam overflow para o formato visual.

14. **Warnings:** permanece o aviso preexistente de fallback da fonte `Google Sans Flex` no build. A auditoria não deve ser confundida com homologação no Supabase hospedado: usa Auth/HTTP simulados e PostgreSQL isolado, sem contatos externos de Instagram/WhatsApp. Os URLs sociais e atributos seguros foram inspecionados.

15. **git diff --check:** evidência em `audits/landing-editorial-diff-check.log`.

16. **git status:** lista completa em `audits/landing-editorial-git-status.txt`; há alterações anteriores no workspace, preservadas. Nenhum staging, commit ou push foi feito.

Capturas e resultado funcional: [índice visual](audits/landing-editorial/SCREENSHOTS.md), [relatório do navegador](audits/landing-editorial/report.json).
