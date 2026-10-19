# Correção exclusiva do fundo botânico

Correção de 18/10/2026. Conteúdo, funcionalidades e posições aprovadas foram preservados; somente a decoração de fundo da landing foi substituída/distribuída. O arquivo original era opaco e os recortes anteriores ficaram excessivamente apagados.

1. **Original fornecido:** `C:/Users/Daniel/Downloads/Imagem do ChatGPT 18 de out. de 2026, 12_43_38.png`, a arte da vinha dourada anexada ao pedido. Original preservado sem alterações.

2. **Asset final:** `public/branding/landing-golden-vine-transparent.webp`. Um único arquivo reutilizado nos recortes, sem cópias físicas por seção.

3. **Fundo original:** opaco. Apesar de possuir canal alpha, todos os 1.572.864 pixels do PNG tinham alpha 255; portanto não havia transparência real. O WebP anterior também era opaco.

4. **Derivação local:** remoção do papel claro conectado às bordas com flood fill offline via Sharp/Node, preservando as regiões claras fechadas das pétalas. Removidos 84,1% dos pixels de papel na resolução original; redimensionamento com reamostragem das bordas alpha. Resultado: 720 × 1080, WebP, 144.052 bytes (aproximadamente 141 KiB), redução de 93,6% sobre o PNG de 2.258.131 bytes. A imagem final tem 627.070 pixels totalmente transparentes, 51.002 parcialmente transparentes e 99.528 opacos. Não houve geração de nova ilustração, serviço online ou download externo. Metadados em `audits/landing-botanical/asset.json` e `validation.json`.

5. **Camada implementada:** `src/components/landing/botanical-background.tsx` e `botanical-background.module.css`. A camada absoluta foi inserida nas seções existentes de `editorial.tsx`, `featured-providers.tsx` e `client-resources.tsx`. Seus CSS Modules tiveram somente ajustes de fundo/empilhamento e remoção dos ornamentos anteriores. Em Por que DecPro, um wrapper transparente mantém a mesma grade e medidas enquanto a decoração alcança as bordas da viewport. Hero, header, footer, `src/app/page.tsx`, `src/app/landing.module.css`, dados e lógica não foram alterados nesta correção. Novo script de revisão: `scripts/audit-landing-botanical.mjs`.

6. **Desktop:** oito recortes visíveis em 1440 e 1920 px.

7. **Tablet:** cinco recortes em 768 px, com escalas reduzidas; são ocultados os de início do conteúdo, Como funciona e Por que DecPro.

8. **Mobile:** dois recortes em 390 e 360 px: fornecedores e CTA final. Os demais não são desenhados.

9. **Posições:** início do conteúdo à esquerda (1), fornecedores à esquerda/direita (2), Como funciona à direita (1), Por que DecPro à esquerda (1), Para clientes à direita (1) e Começa aqui nas laterais (2). Os dois últimos também decoram a transição do creme para o footer; não há floral dentro do footer marrom. Escalas de 440–540 px no desktop, parcialmente fora da viewport, com recortes e rotações distintos.

10. **Intensidade:** desktop 0,32 nos fornecedores; 0,30 no CTA; 0,22 no início; 0,20 em Para clientes; 0,18 em Como funciona; 0,16 em Por que DecPro. Tablet 0,16–0,28; mobile 0,24–0,26. Máscaras protegem a área central e deixam a arte aparecer nas margens e nos espaços verticais já existentes. Fundo creme original preservado.

11. **Sem repeat:** todos os ramos usam `background-repeat: no-repeat`; não há tile, cobertura do body ou estampa repetitiva.

12. **Sem retângulo:** confirmado nas capturas em desktop, tablet e mobile. O papel opaco foi efetivamente removido; a camada usa o WebP transparente, e não apenas uma imagem opaca com baixa opacidade.

13. **Atrás do conteúdo:** camada com `z-index: -1` dentro do contexto isolado da seção, acima do fundo base e abaixo dos elementos reais. Máscaras limitam a decoração às bordas e áreas de respiro. Não cobre textos, cards ou formulários.

14. **Sem captura de cliques:** camada e ramos usam `pointer-events: none`; wrapper tem `aria-hidden="true"`. Posição absoluta e clipping somente no wrapper decorativo; não alteram o fluxo ou acrescentam altura. Não foi usado overflow global em html/body.

15. **Somente na landing:** componente importado apenas pelos componentes da landing. Navegação real para `/entrar` e `/cadastro` confirmou ausência da camada nessas páginas. Nenhum estilo decorativo foi aplicado ao body, painéis, marketplace ou admin.

16. **Revisão visual:** capturas antes/depois em 1920 × 1080, 1440 × 900, 768 × 1024, 390 × 844 e 360 × 800. Revisadas as áreas de fornecedores, Como funciona, laterais, Para clientes, CTA e transição para footer. Conteúdo, destinos e geometria de headings, parágrafos, links, campos, botões e imagens comparados automaticamente: iguais nas cinco larguras, sem overflow horizontal. Footer pixel a pixel idêntico nas cinco larguras; arquivos do hero/header/estrutura principal preservados. A captura da foto do hero apresentou pequena variação de rasterização entre execuções em algumas larguras; código, arquivo da foto, textos e dimensões permaneceram iguais. Console sem erros. Capturas e comparação com a camada ocultada demonstram que a arte é desenhada, e não apenas referenciada no CSS. Teste executado com Next de produção e Chrome locais, transporte Supabase redirecionado para fixture isolada, sem alteração no banco da aplicação.

17. **Lint e testes relacionados:** `npm run lint` aprovado, código 0 e zero warnings após limpeza dos imports do script de auditoria. Os 33 testes existentes relacionados à landing e aos cards passaram, zero falhas. Não foi necessário alterar testes ou lógica de negócio.

18. **Build:** `npm run build` aprovado, código 0. Permanece somente o aviso anterior do Next/Turbopack sobre ausência de valores de fallback da fonte Google Sans Flex. Nenhuma fonte ou configuração foi alterada.

19. **Diff check:** `git -c core.safecrlf=false diff --check` aprovado, código 0. A opção evita apenas mensagens de conversão LF/CRLF; não modifica configuração ou arquivos.

20. **Git status:** inventário integral em `audits/landing-botanical/git-status.txt`, com contagens em `validation.json`. Workspace já continha alterações de diversas rodadas; elas foram preservadas. Zero arquivos staged. Nenhum commit, push, deploy, alteração de ambiente, API, RPC, RLS, Supabase ou migration.

[Índice das capturas](audits/landing-botanical/SCREENSHOTS.md) · [Comparação do navegador](audits/landing-botanical/after/report.json) · [Validação](audits/landing-botanical/validation.json)
