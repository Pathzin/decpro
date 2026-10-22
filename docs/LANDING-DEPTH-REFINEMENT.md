# Refinamento da landing — 20/10/2026

Implementação local, usando o fluxo local do skill Sites. Sem commit, push,
deploy, mudança de autenticação, painéis, Supabase, banco ou migrations.

## 1. Arquivos alterados

- `src/app/page.tsx`: inserção das três novas seções, preservando os blocos atuais.
- `src/components/landing/depth.tsx` (novo): conteúdo e links das três seções.
- `src/components/landing/depth.module.css` (novo): layouts editorial, timeline e
  cliente/profissional, com adaptações de tablet e mobile.
- `src/components/landing/footer.module.css`: compactação do footer existente.
- `src/components/landing/footer.tsx`: atualização de `sizes` da mesma logo.
- `tests/landing-continuation.test.mjs`: atualização da ordem esperada da landing.
- `scripts/audit-landing-depth.mjs` (novo): auditoria local no Chrome, capturas,
  medidas, comparação com o antes e verificação dos links.
- Este relatório e evidências em `docs/audits/landing-depth/`.

## 2–4. Footer anterior, atual e mudanças

| Largura | Antes | Depois |
| --- | ---: | ---: |
| 1920 | 514 px | 309 px |
| 1440 | 508 px | 309 px |
| 1280 | 490 px | 309 px |
| 1024 | 480 px | 309 px |
| 768 | 516 px | 309 px |
| 430 | 649 px | 457 px |
| 390 | 649 px | 457 px |
| 360 | 649 px | 457 px |

Em 1440×900, o footer caiu aproximadamente **39%**, de 508 para 309 px.
No mobile caiu aproximadamente **30%**. Nenhuma altura fixa corta o conteúdo.

Preservados: fundo escuro, mesma logo dourada, slogan, cinco links, Instagram e
WhatsApp confirmados, arte botânica existente, curvas e copyright. Reduzidos:
padding, gaps, fonte do menu, logo, círculos sociais e espaço do copyright.
A logo desktop passou de até 230 para até 168 px (redução de 27%); os círculos
medem 56 px no desktop e 52 px em tablet/mobile. Os links mantêm altura clicável
mínima de 44 px e foco de teclado visível. As curvas usam o mesmo SVG e se adaptam
à nova altura, sem impor altura ao conteúdo.

## 5. Nova seção: organização

Kicker **ORGANIZAÇÃO SEM COMPLICAÇÃO** e título **Seu evento, organizado em um só
lugar.** Composição editorial dividida, com três linhas numeradas e separadores:
Planejamento, Orçamento e propostas, Comunicação. Os textos citam etapas,
informações do evento, convidados/mesas, propostas, gastos e conversas. Os links
levam às ferramentas reais, preservando o destino após login pelo helper já
existente `landingAccess`.

## 6. Nova seção: integração

Kicker **UMA JORNADA MAIS CLARA** e título **Da descoberta ao contrato, tudo faz
parte da mesma jornada.** A linha conecta Encontre, Converse, Receba propostas e
Formalize. O conteúdo explica a relação entre perfil, conversa, solicitação,
proposta com versões e contrato vinculado à proposta aceita. Sem cards grandes;
fundo suavemente contrastante e ícones do projeto. O acesso à contratação usa a
lista existente de propostas, de onde se chega aos detalhes/contrato da proposta.

## 7. Nova seção: parcerias

Kicker **UM ECOSSISTEMA DE EVENTOS** e título **Boas parcerias fazem eventos
extraordinários.** Duas áreas conectadas: quem organiza e quem faz acontecer.
A segunda usa o verde escuro já existente. CTAs apontam ao cadastro de cliente e
ao cadastro profissional já existentes. A mesma arte botânica aparece discretamente
na borda. Sem novas fotografias, números, depoimentos ou provas sociais fictícias.

Os recursos foram conferidos no código real: planejamento (`client-resources`,
rotas/painéis de planejamento), propostas (`cliente/propostas`, apresentação e
versões comerciais), conversas, contratos vinculados às propostas e parcerias
com consentimento (`marketplace/partnerships`). Não houve acesso ao Supabase remoto
para essa conferência.

## 8. Ordem final

1. Hero atual.
2. Recursos DecPro: atalhos e descoberta existentes.
3. Fornecedores em destaque.
4. Como funciona existente.
5. **Seu evento, organizado em um só lugar.**
6. Por que DecPro existente.
7. **Da descoberta ao contrato.**
8. Para clientes existente.
9. **Boas parcerias fazem eventos extraordinários.**
10. Começa aqui existente.
11. Footer compacto.

## 9–11. Desktop, tablet e mobile

- **Desktop:** editorial dividido, timeline horizontal com quatro momentos e
  duas áreas cliente/profissional. Nas larguras 1280–1920, as novas seções mediram
  aproximadamente 672 px, 579–599 px e 666–686 px, respectivamente. O footer mantém
  três áreas, com copyright próximo ao conteúdo principal.
- **Tablet 768:** seção editorial empilhada; timeline em duas colunas; área
  cliente/profissional ainda em duas colunas legíveis; footer de 309 px.
- **Mobile:** texto em coluna, timeline vertical contínua, cliente/profissional
  empilhados. Footer com logo, slogan, menu em duas colunas, redes e copyright.
  Textos e links visíveis, sem scroll lateral nas oito larguras.

Os estilos são CSS Modules e tokens existentes. Componentes novos são renderizados
no servidor; não adicionam estado cliente, chamadas de dados, imagens ou bibliotecas.
Não foram adicionadas animações; o footer preserva `prefers-reduced-motion`.

## 12–15. Capturas inspecionadas

Capturas de viewport:

- [1440×900](audits/landing-depth/after/viewport-1440.png)
- [768×1024](audits/landing-depth/after/viewport-768.png)
- [390×844](audits/landing-depth/after/viewport-390.png)

Comparação full-page:

- Desktop: [antes](audits/landing-depth/before/full-1440.png) /
  [depois](audits/landing-depth/after/full-1440.png).
- Mobile: [antes](audits/landing-depth/before/full-390.png) /
  [depois](audits/landing-depth/after/full-390.png).

Detalhes novos em desktop:

- [Organização](audits/landing-depth/after/organizacao-1440.png)
- [Integração](audits/landing-depth/after/jornada-integrada-1440.png)
- [Parcerias](audits/landing-depth/after/boas-parcerias-1440.png)
- [Footer](audits/landing-depth/after/footer-1440.png)

Também foram geradas/inspecionadas capturas de cada seção em 768 e 390 px e do
footer nas oito larguras. A altura total desktop passou de 3811 para 5554 px na
fixture de 1440; mobile de 7303 para 10061 px em 390. Os perfis das capturas são
registros sintéticos exclusivos do banco local de QA, não novos dados de produção.

## 16–20. Validação e Git

- `npm run lint`: passou.
- `npm test`: **689 passaram, zero falhas**. A suíte usa bancos descartáveis locais;
  nenhum schema ou dado foi aplicado ao Supabase remoto.
- `npm run build`: passou, incluindo TypeScript. Aviso preexistente de fallback
  da fonte Google Sans Flex; não impediu o build.
- `git diff --check`: passou.
- Chrome: **8 larguras aprovadas**, zero erros no console.
- Geometria, texto e destinos do Hero e dos fornecedores em destaque comparados
  ao baseline, sem diferenças. Mesmos links/atributos externos no footer.
- Todos os nove links novos chegaram às intenções corretas de login ou ao cadastro
  correspondente. Links internos, legais e foco do footer também verificados.
- `git status`: somente os arquivos listados nesta tarefa e suas evidências;
  nada staged, commitado ou publicado. A listagem integral está em
  `audits/landing-depth/git-status.txt`.

Os relatórios brutos de medidas estão em
`audits/landing-depth/{before,after}/report.json`.
