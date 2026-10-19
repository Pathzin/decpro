# Footer DecPro — referência em tons terrosos

Rodada de 19/10/2026. Somente o footer foi reformulado visualmente. A referência utilizada foi `C:/Users/Daniel/Downloads/Rodapé Luxuoso DecPro em Tons Terrosos.png`.

1. **Arquivos analisados:** `src/components/landing/footer.tsx`, `footer.module.css`, `src/styles/tokens.css`, `src/app/layout.tsx`, `src/app/landing.module.css`, assets de `public/branding`, testes da landing e scripts de auditoria existentes. Consultados os guias locais de CSS e imagens da versão instalada do Next.

2. **Arquivos alterados:** na aplicação, apenas `src/components/landing/footer.tsx` e `src/components/landing/footer.module.css`. Criado `scripts/audit-landing-luxury-footer.mjs` para comparação e navegação no Chrome; este relatório e evidências em `docs/audits/landing-luxury-footer/`. Nenhum outro arquivo de aplicação ou asset foi alterado nesta rodada.

3. **Componente:** `LandingFooter`, mantendo os mesmos destinos, comportamento dos anchors, targets, rels e rótulos acessíveis dos oito links existentes, incluindo a logo. O menu continua com os cinco itens reais; a mudança é de composição e aparência.

4. **Logo:** oficial `public/branding/decpro-logo.png`, 1316 × 1195, com transparência real. Foi mantido o mesmo desenho e arquivo, renderizado por Next/Image. Um filtro SVG local aplica `--gold-soft` à silhueta para contraste sobre o fundo escuro; não foi criada outra marca ou substituído o asset oficial. Largura de 180–230 px no desktop, 190 px no tablet e 132 px no mobile. Slogan em Rufina, em duas linhas.

5. **Sem caixa branca:** removidos fundo, borda, padding e formato de placa do link da logo. Confirmado no navegador que o background do link é transparente, além da inspeção das capturas.

6. **Tokens:** `--black-premium`, `--brown-dark`, `--gold-soft`, `--text-on-dark` e `--font-display`. Fundo radial sutil entre marrom quente e quase preto, derivado por `color-mix` dos tokens existentes. Não foram adicionados tokens globais, cores hexadecimais ou fontes. Menu, slogan e copyright usam a Rufina já carregada pelo sistema.

7. **Linhas douradas:** SVG leve com duas curvas responsivas e stroke de 1,4 px, sem escala da espessura. Curva superior com opacidade 0,70; inferior 0,22. Divisor vertical de 150 px entre menu e redes no desktop; removido na reorganização tablet/mobile. Divisor horizontal fino antes do copyright, centralizado e com baixa opacidade. No mobile, a curva superior é reposicionada e a inferior é ocultada para não cruzar o conteúdo.

8. **Botânico:** reutilizado `public/branding/landing-golden-vine-transparent.webp`, sem download ou derivação adicional. Recorte à direita/inferior direita, parcialmente fora do footer, com máscara de fade e tratamento dourado pelo mesmo filtro local. Opacidade 0,22 no desktop, 0,18 no tablet e 0,14 no mobile. A região foi estreitada após a revisão para afastar a arte dos links e ícones. Fundo transparente, sem retângulo, sem repeat e sem captura de cliques. Ornamentos têm `aria-hidden` e ficam abaixo do conteúdo; clipping restrito ao próprio footer.

9. **Contatos e navegação:** Instagram <https://www.instagram.com/danizin07._/> e WhatsApp <https://wa.me/5518996716753> (18 99671-6753). Somente esses dois ícones, mantendo `target="_blank"`, `rel="noopener noreferrer"` e os aria-labels existentes. Nenhum contato foi acionado durante o teste. Menu mantém `#categorias`, `#como-funciona`, `#inspiracao`, `/privacidade` e `/termos`. Navegação real dos cinco itens testada, incluindo abertura dos accordions pelos anchors. Foco de teclado visível em champagne, alvos de toque com pelo menos 44 px.

10. **Desktop:** três colunas, marca/slogan à esquerda, menu vertical central e redes à direita. Alturas medidas de 480–514 px nas larguras 1024, 1280, 1440 e 1920. Círculos sociais de 64–80 px, com hover discreto. Copyright centralizado em uma linha em todos os desktops.

11. **Tablet:** em 768 px, duas colunas; marca à esquerda, menu e redes à direita, mantendo ordem semântica. Logo de 190 px e círculos de 66 px. Divisor vertical ocultado. Altura aproximada de 516 px.

12. **Mobile:** em 430, 390 e 360 px, composição empilhada: logo → slogan → menu → redes → divisor → copyright. Logo de 132 px e círculos de 58 px; arte menor no canto direito, sem divisor vertical. Altura aproximada de 649 px. Sem overflow horizontal ou elementos interativos cortados.

13. **Screenshot 1440 × 900:** revisados proporção, logo, slogan, cinco links verticais, círculos, divisor vertical, botânico, curvas e copyright. [Antes](audits/landing-luxury-footer/before/footer-1440.png) · [Depois](audits/landing-luxury-footer/after/footer-1440.png).

14. **Screenshot 768 × 1024:** revisada reorganização em duas colunas, espaço entre menu e redes, leitura e recorte botânico. [Antes](audits/landing-luxury-footer/before/footer-768.png) · [Depois](audits/landing-luxury-footer/after/footer-768.png).

15. **Screenshot 390 × 844:** revisada ordem empilhada, escala da marca, menu, redes, divisores e leitura do copyright. [Antes](audits/landing-luxury-footer/before/footer-390.png) · [Depois](audits/landing-luxury-footer/after/footer-390.png). Também foram testados 1920, 1280, 1024, 430 e 360 px. Zero erros de console. A comparação exigiu conteúdo e geometria idênticos no main nas oito larguras; 23 arquivos fora do footer têm hashes inalterados. A seção Começa aqui ficou pixel a pixel idêntica em 1440, 768 e 390. O Chrome de QA normaliza a aparência das scrollbars para comparar a mesma área útil; nenhum estilo global de overflow foi adicionado à aplicação. Dados do catálogo vêm de fixture isolada, sem alterações no banco da aplicação ou Supabase remoto.

16. **Lint e testes:** `npm run lint` aprovado, código 0 e zero warnings. Os 22 testes relacionados à landing/footer passaram, zero falhas. Incluem destinos reais, contatos, categorias, busca e fluxos existentes; nenhum teste foi removido ou adaptado para relaxar regras da aplicação.

17. **Build:** `npm run build` aprovado, código 0, compilação e TypeScript concluídos. Mantido apenas o aviso anterior do Next/Turbopack sobre ausência de valores de fallback para Google Sans Flex. Nenhuma fonte ou configuração foi alterada.

18. **Diff check:** `git -c core.safecrlf=false diff --check` aprovado, código 0. A opção suprime apenas mensagens de conversão LF/CRLF, sem alterar arquivos ou configuração persistente.

19. **Git status:** inventário integral em `audits/landing-luxury-footer/git-status.txt`; contagens finais em `validation.json`. O workspace já continha alterações de outras rodadas e elas foram preservadas. Zero staged; nenhum commit, push, deploy, alteração de rotas, autenticação, ambiente, Supabase, RLS ou migration.

[Índice visual](audits/landing-luxury-footer/SCREENSHOTS.md) · [Auditoria final](audits/landing-luxury-footer/after/report.json) · [Validação](audits/landing-luxury-footer/validation.json)
