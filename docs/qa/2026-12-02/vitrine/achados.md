# Vitrine do cliente — modo teste (02/12/2026)

Execução curta para validar conexões, permissões e o agente `qa-cliente-vitrine`. Não é o diagnóstico completo.

- Persona: `cliente1@qa.test` (sessão `vitrine`)
- Origem: `http://127.0.0.1:3001`
- Rotas: `/`, `/buscar`, `/buscar?category=bartender`, `/p/profissional-b05a9bf663cd4114a761`
- Viewports: 390 x 844 e 1440 x 900

## Métricas (390 px)

| Métrica | Valor |
| --- | --- |
| Categorias visíveis sem rolar em `/buscar` | 0 em lista; a categoria é um `<select>` nativo fechado (22 opções: 21 categorias e "Todas"; `other` aparece como "Outros") |
| Altura da lista de categorias (`scrollHeight`) | Não se aplica: o `<select>` tem 48 px; a lista aberta é o seletor nativo do sistema |
| Altura total de `/buscar` sem filtro | 6626 px (12 cards por página, com paginação) |
| Home até `/buscar` | Sem atalho direto: "Buscar fornecedores" (y = 950 px, exige 1 rolagem) recusa a busca sem cidade |
| `/buscar` até o perfil do Bartender | 4 toques e 1 rolagem |

Sequência medida em `/buscar`:

1. Toque no seletor "Categoria".
2. Toque em "Bartender" (último item antes de "Outros"; no iOS pede rolagem dentro do seletor nativo).
3. Toque em "Pesquisar". A página recarrega em `scrollY = 0` e o card fica em y = 1275 px.
4. Uma rolagem de cerca de 600 px.
5. Toque em "Ver perfil" (110 x 50 px) e chegada em `/p/profissional-a383d89059414c279b25` (Mendes Drinks).

## Achados

### Galeria corta todas as fotos para a mesma proporção
- Severidade: média
- Perfil: cliente1@qa.test
- Rota: /p/profissional-b05a9bf663cd4114a761
- Viewport: 390 px e 1440 px
- Evidência: docs/qa/2026-12-02/vitrine/06-galeria-390.png, docs/qa/2026-12-02/vitrine/09-perfil-1440.png. Todas as miniaturas medem 308 x 210 px (390) e 345 x 210 px (1440) com `object-fit: cover`, para originais 1:1 (640x640), 4:5 (512x640) e 16:9 (640x360). A capa 16:9 ocupa 1168 x 210 px em 1440 (cerca de 5,6:1) e o texto da arte fica cortado.
- Causa provável: altura fixa em `.image` usada pela capa e pelos cards (`src/components/growth/public-profile-view.tsx:27` e `:37`; CSS do módulo).
- Correção sugerida: usar `aspect-ratio` por foto (ou 4:5 padrão no feed) e uma altura de capa proporcional à largura.

### Ampliar foto abre a imagem crua em outra aba, sem lightbox
- Severidade: média
- Perfil: cliente1@qa.test
- Rota: /p/profissional-b05a9bf663cd4114a761
- Viewport: 390 px e 1440 px
- Evidência: cada miniatura é `<a target="_blank" href="/p/<slug>/imagem/<arquivo>.optimized.webp">`. Não há navegação entre fotos nem retorno ao feed.
- Causa provável: `src/components/growth/public-profile-view.tsx:37`
- Correção sugerida: visor na mesma página com anterior/próxima, Esc e foco devolvido à miniatura.

### Cliente logado vê "Entrar para conversar" no perfil público
- Severidade: baixa
- Perfil: cliente1@qa.test
- Rota: /p/profissional-b05a9bf663cd4114a761
- Viewport: 390 px e 1440 px
- Evidência: docs/qa/2026-12-02/vitrine/05-perfil-390.png. Cabeçalho, "Conversar" e "Solicitar orçamento" apontam para `/entrar?next=...` com sessão ativa.
- Causa provável: página pública cacheada sem estado de sessão (`landingAccess`, `public-profile-view.tsx:25`). Pode ser intencional pelo limite de cache.
- Correção sugerida: texto neutro ("Conversar com o profissional") no cabeçalho; confirmar que `/entrar` redireciona direto quem já tem sessão.

### Busca volta ao topo e esconde o resultado
- Severidade: baixa
- Perfil: cliente1@qa.test
- Rota: /buscar?category=bartender
- Viewport: 390 px
- Evidência: docs/qa/2026-12-02/vitrine/03-buscar-bartender-390.png, docs/qa/2026-12-02/vitrine/04-card-bartender-390.png. Depois de "Pesquisar", o único resultado fica em y = 1275 px, fora da primeira tela. O formulário ocupa a tela inteira.
- Causa provável: formulário de 5 campos sempre expandido antes da lista.
- Correção sugerida: recolher os filtros no celular depois da busca ou levar o foco e a rolagem para o resumo "1 profissional encontrado".

### "Buscar fornecedores" da home exige cidade
- Severidade: baixa
- Perfil: cliente1@qa.test
- Rota: /
- Viewport: 390 px
- Evidência: docs/qa/2026-12-02/vitrine/01-home-390.png. Com os campos vazios, a mensagem "Informe a cidade do evento para consultar os perfis públicos." aparece e não há navegação para `/buscar`.
- Causa provável: `src/components/landing/search.tsx:38`
- Correção sugerida: aceitar busca sem cidade e levar a `/buscar` com os filtros vazios, ou oferecer um link "Ver todos".

### Texto da arte cortado no card do Bartender
- Severidade: baixa
- Perfil: cliente1@qa.test
- Rota: /buscar?category=bartender
- Viewport: 390 px
- Evidência: docs/qa/2026-12-02/vitrine/04-card-bartender-390.png ("aio Mendes" cortado à esquerda).
- Causa provável: mesmo `object-fit: cover` com altura fixa; a imagem gerada pelo seed tem texto junto à borda.
- Correção sugerida: tratar junto com o achado da galeria.

## Limitações

- Modo teste: não foram avaliados textos longos, teclado, movimento reduzido nem a comparação completa entre 390 e 1440.
- O primeiro `browser-login.mjs` falhou duas vezes: o campo de e-mail ficou vazio após o `fill` (provável corrida de hidratação). O login foi concluído preenchendo o e-mail na mesma sessão e clicando em "Entrar"; a senha já estava no campo e não foi exibida.
