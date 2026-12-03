# Preservar a identidade e revisar a interface

A identidade atual do Romam está implementada em `src/styles/tokens.css`, `src/app/layout.tsx` e nos componentes compartilhados. Use esses arquivos como fonte; relatórios de marcas anteriores são históricos.

As fontes atuais são Geist para a interface, Geist Mono para dados, Cormorant Garamond para títulos editoriais e Libre Baskerville para o wordmark. Preserve cores, espaçamentos, bordas, ícones e hierarquia existentes. Uma skill de design não autoriza redesign.

Ao alterar uma interface, verifique:

- HTML semântico, labels, nomes acessíveis e foco visível
- Operação por teclado e alvos de toque
- Contraste, textos longos e ausência de overflow horizontal
- Estados vazio, carregando, erro e sucesso
- Larguras de 320/390, 768 e 1440 px e movimento reduzido

As auditorias locais usam componentes reais e dados fictícios. Elas complementam a navegação autenticada em staging; não comprovam entrega de notificações ao celular ou fluxos com contas reais.

Na entrada pública, a home mostra oito especialidades em destaque, uma chamada abaixo dos cards para explorar o catálogo completo e depois um resumo visual de quatro passos. A chamada na primeira dobra leva a esse resumo. A página `/como-funciona` aprofunda cadastro, descoberta, propostas e planejamento com ilustrações, âncoras por etapa e entradas para cliente e profissional. Preserve o texto curto da home e mantenha instruções detalhadas no guia, usando os nomes reais dos controles de cadastro.

As quatro fotos dos passos detalhados em `/como-funciona` ficam em `public/images/how-it-works/`. Cada cena ilustra a ação da etapa; mantenha o assunto visível à direita do painel sobreposto.

O carrossel da primeira dobra usa as fotos existentes da cerimônia, mesa, iluminação e detalhes da cerimônia. A troca é automática, com pausa fora da tela e quando o usuário prefere movimento reduzido. O card acompanha a imagem; não exiba barras de progresso sobre ela.

Na página `/especialidades`, cada categoria ativa do catálogo tem uma foto editorial em proporção 4:5. As imagens novas ficam em `public/images/categorias/`; o mapeamento por ID está em `src/components/landing/category-visuals.ts`. Preserve o assunto central no card e na página da especialidade, com título legível sobre a foto.
Na home, mantenha somente as oito especialidades em destaque, sem seção de profissionais em destaque. O link “Ver todas” leva ao catálogo completo.

Na página `/para-fornecedores`, a prévia do perfil público mostra dados ilustrativos com a mesma sequência de informações do perfil real: especialidade e cidade, nome, capa, preço sob consulta, caminhos para conversar ou solicitar orçamento e portfólio. A legenda esclarece que fotos e dados são exemplos. As três fotografias florais em `public/images/providers-preview/` foram geradas para seus formatos de exibição, sem recorte agressivo.

No editor de perfil do fornecedor, a aba “Fotos e portfólio” reúne avatar, galeria e capa. O link “Prévia do perfil” abre a versão autenticada para o responsável, inclusive em rascunho. O cliente com login vê o mesmo componente visual com as ações de contato habilitadas conforme sua conta. A página pública sem login exige publicação e usa a rota `/p/[slug]`.

A seção pública “Inspiração para o seu evento” foi retirada da home, junto dos links no cabeçalho desktop/mobile e no rodapé. A âncora `/#inspiracao` não tem mais uma seção de destino. A organização de referências visuais dos eventos privados e as fotografias usadas em outras seções continuam disponíveis.

Validação desta remoção: `npm run check` concluído com build isolado; navegação verificada no servidor de desenvolvimento em 320, 390, 768 e 1440 px, sem seção ou links de inspiração e sem overflow. Menu mobile e Escape conferidos; ferramentas do Next não reportaram erros de compilação.

Os resultados públicos (`/buscar`, `/[category]/[region]` e `/especialidades/[group]`) usam um único card, `PublicProviderCard` em `src/components/growth/public-provider.tsx`. Ele mostra somente a foto, a categoria, o nome da empresa, a cidade e a UF, a descrição em até duas linhas e o botão "Ver perfil". Perfis demonstrativos mantêm a marca discreta ao lado da categoria. A foto fica em um contêiner 16:9 com `object-fit: contain` sobre `--linen`: o formato coincide com a miniatura gerada no upload (640 x 360), então a capa aparece inteira, e fotos em outra proporção ganham margens em vez de serem recortadas. Preço, avaliações, selos e o nome do responsável ficam no perfil público.

Em `/buscar` e nas páginas de especialidade, uma faixa horizontal (`CategoryStrip` em `src/components/growth/category-strip.tsx`) leva a cada categoria com um toque. O item "Ver todas" fica fixo no fim da faixa e abre uma folha com as 21 categorias e um campo que as filtra. A folha usa o atributo nativo `popover`, então abre e fecha sem JavaScript; o filtro depende de JavaScript, e os links funcionam sem ele. Nas páginas de especialidade, a cidade é um filtro opcional: sem ela, a lista mostra profissionais de todo o Brasil.
