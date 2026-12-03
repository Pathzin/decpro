# Vitrine do cliente — modo completo (02/12/2026)

Aprofunda o teste curto em `docs/qa/2026-12-02/vitrine/achados.md`. Os achados já registrados nele (galeria com altura fixa, ampliação em outra aba, "Entrar para conversar" com sessão ativa, busca que volta ao topo, busca da home que exige cidade) não são repetidos; quando reaparecem, este relatório só acrescenta medidas novas.

- Personas: anônimo (sessão `vitrine-anon`), `cliente1@qa.test` (`vitrine-c1`) e, para o item 4, `fornecedor-photographer@qa.test` (`vitrine-forn`)
- Origem: `http://127.0.0.1:3001` (servidor de desenvolvimento; `fillHomeWithDemoProfiles` mistura perfis ilustrativos no feed de especialidade, `src/components/landing/sample-providers.ts:49`)
- Viewports: 320 x 844, 390 x 844, 768 x 1024 e 1440 x 900
- Rotas: `/`, `/especialidades`, `/especialidades/bartender`, `/especialidades/fotografos`, `/bartender/belo-horizonte-mg`, `/fotografos/sao-paulo-sp`, `/buscar`, `/p/profissional-57413d318a354815badd` (Couto Cerimonial), `/p/profissional-88a2061a47a9491397ae` (Moreira Fotografia), `/perfil-publico` (aba "Fotos e portfólio")

## 1. Escolher uma das 21 categorias no celular

### Lista de categorias em `/especialidades`

| Viewport | Primeiro card (y) | Categorias inteiras sem rolar | Altura da lista | Bartender (y) | Card |
| --- | --- | --- | --- | --- | --- |
| 320 | 873 | 0 (nenhuma parcial) | 1214 px | 1874 | 135 x 101 |
| 390 | 807 | 0 (2 parciais) | 1503 px | 2044 | 170 x 128 |
| 768 | 737 | 3 (3 parciais) | 1074 px | 1669 | 226 x 141 |
| 1440 | 972 | 0 | 1193 px | 1777 | 300 x 187 |

A primeira dobra é ocupada pelo título, pelo texto e pelo campo opcional de cidade. A home mostra 8 grupos (não as 21 categorias); Bartender não está entre eles. Em `/buscar` as categorias ficam em um `<select>` nativo (22 opções).

### Toques e rolagens até a lista de Bartender (390 px, anônimo e cliente1)

Rolagem = um gesto de cerca de 650 px. Meta do dono: no máximo 2 toques.

| Origem | Caminho | Toques | Digitação | Rolagens | Atinge a meta |
| --- | --- | --- | --- | --- | --- |
| `/` (busca da home) | rolar até o formulário (y = 816–950); tocar "Serviço", digitar "Bar" e tocar a sugestão "Bartender"; tocar "Cidade", digitar "Belo" e tocar "Belo Horizonte - MG"; tocar "Buscar fornecedores". Chega em `/bartender/belo-horizonte-mg` com o card em y = 406 | 5 | 2 | 1 | Não |
| `/` (catálogo) | tocar "Menu" e "Fornecedores" (ou rolar 2x até "Ver todas", y = 1483); rolar 2x até Bartender (y = 2044); tocar Bartender; tocar a cidade, digitar e tocar a sugestão; tocar "Ver profissionais". A página recarrega em `scrollY = 0` e o resultado fica em y = 1324 | 6 | 1 | 3 | Não |
| `/especialidades` | rolar 2x; tocar Bartender; cidade (2 toques e digitação); "Ver profissionais"; rolar 1x | 4 | 1 | 3 | Não |
| `/buscar` | tocar "Categoria"; tocar "Bartender" (no iOS, rolar dentro do seletor nativo); tocar "Pesquisar"; rolar 1x (resultados a partir de y = 922) | 3 | 0 | 1 (+1 no seletor) | Não |

Nenhum caminho chega à lista em 2 toques. O caminho com menos toques (`/buscar`) é o único sem cidade obrigatória, e mesmo assim a categoria fica escondida em um seletor nativo.

Prints: `01-home-dobra-390.png`, `02-especialidades-dobra-390.png`, `03-especialidade-bartender-390.png`, `03b-especialidade-bartender-390-full.png`, `04-especialidade-cidade-digitando-390.png`, `05-especialidade-bartender-card-390.png`, `06b-categoria-regiao-bartender-390-full.png`, `07-buscar-dobra-390.png`, `09-especialidades-dobra-1440.png`.

## 2. Cards de fornecedor

Há dois componentes de card na vitrine pública:

- `PublicProviderCard` (`src/components/growth/public-provider.tsx:4`), usado em `/buscar` (`src/app/buscar/page.tsx:39`), `/[category]/[region]` (`src/app/[category]/[region]/page.tsx:29`) e nos resultados da home (`src/components/landing/search-results.tsx:18`).
- `SupplierCard` (`src/components/home/sections.tsx:96-106`), usado em `/especialidades/[group]` (`src/app/especialidades/[group]/page.tsx:115`).

### Informações exibidas

| Informação | `PublicProviderCard` (`/buscar`, `/[category]/[region]`) | `SupplierCard` (`/especialidades/[group]`) | Meta do dono |
| --- | --- | --- | --- |
| Foto | capa ou avatar `.thumb.webp` 640 x 360, recortada em 3:2 (308 x 205 em 390) | capa recortada em 4:5 (168 x 210 em 390) | grande, proporção preservada |
| Categoria | sim (sobretítulo) | sim | sim |
| Nome da empresa | sim (h2) | sim | sim |
| Nome do responsável | sim ("Caio Mendes · …") | não | não |
| Cidade e UF | sim | sim | sim |
| Selo de verificação | texto "✓ Perfil verificado" | etiqueta "Verificado" sobre a foto | não |
| Avaliações | "Ainda não possui avaliações" ou "4.8 / 5 · n avaliações" | "Novo no Romam" ou "★ 4,8 (n)" | não |
| Preço | "A partir de R$ 9.350,00" ou "Preço sob consulta" | não | não |
| Descrição de 1–2 linhas | não | não | sim |
| Aviso de demonstração | "Perfil demonstrativo" | "· Ilustrativo" | — |
| Chamada para ação | botão "Ver perfil →" 110 x 50 | nenhum: o card inteiro é o link ("Conhecer o perfil de …") | botão único "Ver perfil" |

### Altura e cards por dobra

| Rota | Viewport | Colunas | Card | Primeiro card (y) | Cards na 1ª dobra | Cards por tela depois |
| --- | --- | --- | --- | --- | --- | --- |
| `/buscar` | 320 | 1 | 280 x 394 | 922 | 0 | ~2 |
| `/buscar` | 390 | 1 | 350 x 441 | 922 | 0 | ~1,8 |
| `/buscar` | 768 | 2 | 354 x 444 | 652 | 2 parciais | ~4,4 |
| `/buscar` | 1440 | 3 | 387 x 465 | 531 | 3 parciais | ~5,6 |
| `/especialidades/fotografos` (São Paulo) | 320 | 2 | 133 x 309 | 1322 | 0 | ~5 |
| `/especialidades/fotografos` | 390 | 2 | 168 x 315 | 1352 | 0 | ~5 |
| `/especialidades/fotografos` | 768 | 2 | 346 x 524 | 1244 | 0 | ~3,9 |
| `/especialidades/fotografos` | 1440 | 4 (2 ocupadas) | 295 x 460 | 929 | 0 | ~7,8 |
| `/fotografos/sao-paulo-sp` | 320 | 1 | 280 x 394 | 450 | 1 parcial | ~2 |
| `/fotografos/sao-paulo-sp` | 390 | 1 | 350 x 441 | 450 | 1 parcial | ~1,8 |
| `/fotografos/sao-paulo-sp` | 768 | 2 | 354 x 466 | 401 | 2 parciais | ~4,4 |
| `/fotografos/sao-paulo-sp` | 1440 | 2 | 590 x 623 | 430 | 2 parciais | ~2,9 |

Prints: `05-especialidade-bartender-card-390.png`, `06-categoria-regiao-bartender-390.png`, `08-buscar-cards-390.png`, `10-buscar-cards-1440.png`, `11-especialidade-fotografos-cards-1440.png`, `12-categoria-regiao-fotografos-1440.png`.

## 3. Perfil público

### Ordem dos blocos (390 px)

| Bloco | Moreira Fotografia (y) | Couto Cerimonial (y) |
| --- | --- | --- |
| Cabeçalho "Romam" / "Entrar para conversar ou solicitar orçamento" | 32 | 32 |
| Trilha | 86 | 86 |
| Hero: categoria · cidade, nome (h1 em 224), responsável, capa 318 x 210, preço, "Conversar" e "Solicitar orçamento" | 224–646 | 224–646 |
| Sobre + Áreas de atendimento | 748 | 748 |
| Confiança | 972 | 972 |
| Portfólio | 1087 (7 fotos) | 1087 (6 fotos) |
| Avaliações | 3179 | 2885 |
| Altura total | 3342 px | 3048 px |

### Galeria

| Medida | 390 | 768 | 1440 |
| --- | --- | --- | --- |
| Colunas | 1 | 2 | 3 |
| Caixa de cada foto | 308 x 210 | 312 x 210 | 345 x 210 |
| Capa | 318 x 210 (original 1600 x 900) | 696 x 210 | 1168 x 210 |
| Altura total da página | 3342 | 2249 | 1960 |

- Parte visível de cada original na caixa de 308 x 210: 4:5 = 55% da altura, 1:1 = 68%, 16:9 = 83% da largura.
- Cada foto ocupa 25% da altura da tela em 390 px (210 de 844). Passo entre fotos: 295 px (card com borda, padding e legenda), ou seja, cerca de 2,9 fotos por tela.
- `<img>` simples, não `next/image` (`src/components/growth/public-profile-view.tsx:2` desliga a regra). Sem `srcset`/`sizes`; usa `.thumb.webp` (512 x 640, 640 x 640, 640 x 360) em todos os tamanhos.
- `loading="lazy"` e `decoding="async"` funcionam: fotos fora da tela ficam com `naturalWidth = 0` até a rolagem. A capa carrega sem `lazy` (correto para LCP).
- Visualizador: link `target="_blank"` para `.optimized.webp` (1080 x 1350). Sem gesto, sem anterior/próxima, sem voltar ao feed (já registrado no teste curto; print novo `16-ampliar-nova-aba-390.png`).
- O título "Portfólio · 7 fotos" e "Avaliações" medem 14 px, contra 22,4 px de "Sobre" e "Confiança".

Dá vontade de continuar vendo? Não. O portfólio começa depois de 1,3 tela de texto; cada foto vira uma faixa horizontal baixa, igual às outras, dentro de um card com borda e legenda; as fotos verticais (o formato mais comum de fotógrafo) perdem quase metade; tocar em uma foto tira o cliente da página. Em 1440 a grade de 3 colunas com 210 px de altura parece uma lista de arquivos, e a sétima foto fica sozinha na última linha.

Prints: `13-perfil-fotografo-topo-390.png`, `14-perfil-fotografo-galeria-390.png`, `15-perfil-fotografo-390-full.png`, `16-ampliar-nova-aba-390.png`, `17-perfil-fotografo-galeria-768.png`, `17-perfil-fotografo-galeria-1440.png`, `18-perfil-fotografo-topo-1440.png`, `19-perfil-cerimonial-390-full.png`.

## 4. Envio de fotos pelo fornecedor

Rota `/perfil-publico` (o link `/profissional/perfil` redireciona para ela), aba "Fotos e portfólio", 390 px.

- Componente: `PhotoUpload` em `src/components/marketplace/profile-media.tsx:11-27`; itens da galeria em `PhotoItem`, `profile-media.tsx:26-31`; capa em `profile-media.tsx:42`.
- Um arquivo por vez (`multiple` ausente, `profile-media.tsx:18`); JPG, PNG ou WebP até 5 MB; sem HEIC.
- Ao escolher o arquivo, a prévia aparece no botão de adicionar, com "Legenda opcional", "Publicar foto" e "Cancelar seleção". Nada é enviado antes de "Publicar foto". A seleção foi cancelada neste teste; nenhum dado foi alterado.
- A prévia usa caixa 4:3 com `object-fit: cover` (`src/components/marketplace/profile-editor.module.css:120` e `:24`). Uma foto 9:16 de 900 x 1600 apareceu como 296 x 222, com cerca de 75% da altura cortada.
- Na mesma aba, as fotos já publicadas aparecem com alturas diferentes (298 x 373 para 4:5, 298 x 224 para 16:9, 298 x 298 para 1:1), porque o `aspect-ratio: 4/3` cede à altura da imagem. O perfil público corta todas para 210 px. O fornecedor vê três enquadramentos diferentes e nenhum corresponde ao que o cliente verá.

Prints: `20-fornecedor-fotos-390.png`, `21-fornecedor-previa-upload-9x16-390.png`.

## Achados

### Escolher a categoria não mostra fornecedores: a cidade é obrigatória antes da lista
- Severidade: alta
- Perfil: anônimo e cliente1@qa.test
- Rota: /especialidades/bartender
- Viewport: 320, 390, 768 e 1440 px
- Evidência: docs/qa/2026-12-02/completo/vitrine/03b-especialidade-bartender-390-full.png. Depois do toque na categoria, a página mostra "Escolha a cidade do evento acima para ver os profissionais de bartender". São mais 3 toques, digitação e recarga em `scrollY = 0`, com o resultado em y = 1324 (1 rolagem). Nenhum dos 4 caminhos medidos atinge a meta de 2 toques (mínimo: 3 toques em `/buscar`, 4 em `/especialidades`, 5 na home).
- Causa provável: `src/app/especialidades/[group]/page.tsx:62` (`const feed = region ? … : null`) e o campo `required` em `:90`.
- Correção sugerida: listar a categoria sem cidade (ordem nacional ou por UF) e manter a cidade como filtro opcional; ao filtrar, ancorar em `#feed`.

### Galeria do perfil não funciona como feed: fotos de 210 px, recorte de até 45% e título sem hierarquia
- Severidade: alta
- Perfil: cliente1@qa.test e anônimo
- Rota: /p/profissional-88a2061a47a9491397ae
- Viewport: 390, 768 e 1440 px
- Evidência: docs/qa/2026-12-02/completo/vitrine/14-perfil-fotografo-galeria-390.png, docs/qa/2026-12-02/completo/vitrine/17-perfil-fotografo-galeria-1440.png. Foto 308 x 210 em 390 (25% da tela), 345 x 210 em 1440; 4:5 mostra 55% da altura; portfólio começa em y = 1087; título de 14 px. Complementa o achado do teste curto com as medidas por viewport e a ordem dos blocos.
- Causa provável: `.image{height:210px;object-fit:cover}` e `.grid` com `minmax(290px,1fr)` em `src/components/growth/growth.module.css:1`; figura dentro de `.card` em `src/components/growth/public-profile-view.tsx:37`; seção fora de `.card` sem estilo de título em `:36`; ordem dos blocos em `:27-41`.
- Correção sugerida: feed de largura total no celular com `aspect-ratio` da própria foto (limitado entre 4:5 e 16:9), sem borda nem legenda técnica; portfólio logo após o hero; `next/image` com `sizes` ou `srcset` com `.thumb` e `.optimized`.

### Visualizador sem tela cheia nem gesto
- Severidade: média
- Perfil: cliente1@qa.test
- Rota: /p/profissional-88a2061a47a9491397ae
- Viewport: 390 e 1440 px
- Evidência: docs/qa/2026-12-02/completo/vitrine/16-ampliar-nova-aba-390.png. O toque abre uma aba nova com o WebP cru (1080 x 1350); não há deslizar para a próxima, fechar com gesto nem voltar à posição no feed. Complementa o achado do teste curto.
- Causa provável: `src/components/growth/public-profile-view.tsx:37` (`<a target="_blank">`).
- Correção sugerida: `<dialog>` em tela cheia com rolagem horizontal `scroll-snap` (gesto nativo, sem biblioteca), setas e Esc no teclado, foco devolvido à miniatura e o link atual como alternativa sem JavaScript.

### Cards não seguem a meta e variam entre rotas
- Severidade: média
- Perfil: anônimo e cliente1@qa.test
- Rota: /buscar, /especialidades/fotografos, /fotografos/sao-paulo-sp
- Viewport: 320, 390, 768 e 1440 px
- Evidência: docs/qa/2026-12-02/completo/vitrine/08-buscar-cards-390.png, docs/qa/2026-12-02/completo/vitrine/05-especialidade-bartender-card-390.png, docs/qa/2026-12-02/completo/vitrine/11-especialidade-fotografos-cards-1440.png. Nenhum card tem descrição; ambos recortam a foto (3:2 e 4:5) e cortam o texto da arte; `PublicProviderCard` acrescenta responsável, avaliações e preço (441 px de altura e 1,8 card por tela em 390); `SupplierCard` não tem botão. Na primeira dobra de 390 px, nenhuma das três rotas mostra um card inteiro.
- Causa provável: dois componentes (`src/components/growth/public-provider.tsx:4` e `src/components/home/sections.tsx:96-106`) com conteúdos diferentes.
- Correção sugerida: um card só para as três rotas, com foto, categoria, nome, cidade, descrição em 2 linhas (`line-clamp`) e botão "Ver perfil"; remover preço, avaliações e responsável do card (continuam no perfil).

### Prévia do envio de fotos corta a imagem e não mostra como o cliente a verá
- Severidade: média
- Perfil: fornecedor-photographer@qa.test
- Rota: /perfil-publico (aba "Fotos e portfólio")
- Viewport: 390 px
- Evidência: docs/qa/2026-12-02/completo/vitrine/21-fornecedor-previa-upload-9x16-390.png. Foto 9:16 exibida como 296 x 222 (4:3, cover); as fotos publicadas aparecem com outras proporções no editor e com 210 px fixos no perfil público.
- Causa provável: `src/components/marketplace/profile-editor.module.css:120` (`aspect-ratio:4/3`) e `:24` (`.portfolioAdd img{object-fit:cover}`); `src/components/marketplace/profile-media.tsx:20`.
- Correção sugerida: prévia com `object-fit: contain` ou na proporção do arquivo e, depois da correção da galeria, o mesmo enquadramento do feed público.

### Cliente logado precisa digitar a cidade do próprio evento
- Severidade: média
- Perfil: cliente1@qa.test
- Rota: /especialidades/bartender, /especialidades, /
- Viewport: 390 px
- Evidência: com sessão ativa e evento em São Paulo – SP, os campos `local`, `location` e `city` chegam vazios; o caminho continua com 3 toques e digitação extras.
- Causa provável: `src/app/especialidades/[group]/page.tsx:90` lê apenas a query string. A página é pública e pode estar cacheada sem sessão.
- Correção sugerida: no link do painel do cliente para o catálogo, incluir `?city=…&state=…` do evento ativo, sem tornar a página dinâmica.

### Títulos "Portfólio" e "Avaliações" menores que o texto do card
- Severidade: baixa
- Perfil: anônimo
- Rota: /p/profissional-88a2061a47a9491397ae
- Viewport: 390 e 1440 px
- Evidência: docs/qa/2026-12-02/completo/vitrine/14-perfil-fotografo-galeria-390.png. `h2` de 14 px contra 22,4 px de "Sobre".
- Causa provável: `.card h2` só estiliza títulos dentro de `.card` (`src/components/growth/growth.module.css:1`); `public-profile-view.tsx:36` e `:41`.
- Correção sugerida: aplicar o mesmo estilo de `h2` às duas seções.

### Contagem com concordância errada e cabeçalho sem a identidade da home
- Severidade: baixa
- Perfil: anônimo e cliente1@qa.test
- Rota: /bartender/belo-horizonte-mg, /buscar
- Viewport: 390 px
- Evidência: docs/qa/2026-12-02/completo/vitrine/06b-categoria-regiao-bartender-390-full.png ("1 profissionais reais publicados"). O cabeçalho é só "Romam" e "Planejar meu evento" (para `/cadastro/cliente`, mesmo com sessão de cliente), diferente do `HomeHeader` de `/especialidades`.
- Causa provável: `src/app/[category]/[region]/page.tsx:26` e `:28`; `src/app/buscar/page.tsx:25`.
- Correção sugerida: singular/plural como em `/especialidades/[group]/page.tsx:71`; reutilizar `HomeHeader`.

### Cards de categoria em paisagem, contra o 4:5 do guia
- Severidade: baixa
- Perfil: anônimo
- Rota: /especialidades
- Viewport: 390 e 1440 px
- Evidência: docs/qa/2026-12-02/completo/vitrine/02-especialidades-dobra-390.png, docs/qa/2026-12-02/completo/vitrine/09-especialidades-dobra-1440.png. Cards de 170 x 128 e 300 x 187; `docs/design.md` descreve fotos editoriais em 4:5.
- Causa provável: `.card` em `src/app/especialidades/page.module.css`.
- Correção sugerida: confirmar com o dono qual proporção vale; se a lista precisa caber em menos rolagem, manter a paisagem e atualizar o guia.

## Limitações

- Servidor de desenvolvimento: o feed de especialidade inclui perfis ilustrativos (ex.: "1 profissional de fotógrafos" com 2 cards).
- O login de cliente1 informou falha, mas a sessão estava autenticada depois de 8 s (redirecionamento lento em "Abrindo seu espaço…").
- Seletores nativos (`<select>`, `<datalist>`) foram contados como 1 toque por escolha; no iOS, as últimas opções exigem rolagem dentro do seletor.
- Imagens do seed são artes geradas com texto junto às bordas; o recorte de fotos reais pode ser mais ou menos visível.
- Não avaliados: movimento reduzido e leitor de tela.
