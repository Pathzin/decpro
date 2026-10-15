# Landing pública DecPro — referência de 14/10/2026

Registro da primeira etapa. A continuação atual, as jornadas e o CTA substituídos
estão documentados em [LANDING-CONTINUATION.md](LANDING-CONTINUATION.md).

Somente a página `/` e seus componentes foram refeitos. Não houve alteração de
autenticação, painéis autenticados, schema, migrations, autorização ou deploy.

## Composição

Hero com fotografia real, painel creme, tipografia Rufina, ornamento em traço
dourado, navegação, busca, seis atalhos, card de verificação sem números e seis
cards fotográficos de categorias. Abaixo: quatro passos, mosaico institucional
com seis imagens, CTAs e rodapé. Blog não existe no projeto e foi omitido.

## Fotografias baixadas

Arquivos em `public/images/landing/`, convertidos com Sharp em WebP, sem hotlink.
As fotografias são institucionais, não representam profissionais cadastrados,
clientes, avaliações ou endossos ao DecPro. Licença: [Pexels](https://www.pexels.com/license/).

| Arquivo | Uso | Autor e página original | Tamanho local |
| --- | --- | --- | ---: |
| `hero-bride.webp` | Hero e casamento no mosaico | [Alexander Mass](https://www.pexels.com/photo/bride-and-groom-at-the-reception-25491319/) | 463.014 B |
| `decoration.webp` | Decoração e mesas | [Alex Kad](https://www.pexels.com/photo/flowers-and-candles-on-top-of-a-table-11745329/) | 38.660 B |
| `buffet.webp` | Buffet | [amine photographe](https://www.pexels.com/photo/assorted-appetizers-on-elegant-serving-plate-30446144/) | 56.646 B |
| `photography.webp` | Foto e Vídeo | [Ryan Peck](https://www.pexels.com/photo/close-up-shot-of-a-black-camera-10357232/) | 11.244 B |
| `music.webp` | Música | [Yan Krukau](https://www.pexels.com/photo/women-singing-and-a-man-playing-the-saxophone-9002054/) | 45.394 B |
| `ceremony.webp` | Espaços e cerimônia | [Luiz Lorencetti](https://www.pexels.com/photo/beautiful-beachside-wedding-arch-with-ocean-view-31224897/) | 224.594 B |
| `flowers.webp` | Cerimonial e flores | [Leeloo The First](https://www.pexels.com/photo/flowers-and-candles-on-a-table-4887772/) | 73.068 B |
| `cake.webp` | Confeitaria no mosaico | [Jonathan Borba](https://www.pexels.com/photo/a-wedding-cake-on-a-plateau-19063543/) | 38.352 B |
| `lighting.webp` | Iluminação no mosaico | [Amar Preciado](https://www.pexels.com/photo/people-attending-an-event-walking-under-light-strings-10360899/) | 69.692 B |

Total das nove fotos: 1.020.664 bytes. Logo e botânicos já existiam.
`line-flourish.svg` é um ornamento vetorial local, sem dependência externa.

## Destinos e busca

| Elemento | Destino/comportamento |
| --- | --- |
| Logo | `/` |
| Fornecedores | `#categorias`, experiência pública na própria landing |
| Como funciona | `#como-funciona`, com scroll suave respeitando movimento reduzido |
| Inspiração | `#inspiracao` |
| Entrar / Criar conta | `/entrar` / `/cadastro` |
| Atalho/card sem localização | Seleciona o serviço na busca da landing |
| Categoria com cidade/UF | Página regional pública existente `/{seo_slug}/{cidade-uf}` |
| Foto e Vídeo / Música com localização | Resultados na própria landing com duas categorias reais |
| Ver todas | `/cliente/explorar`, exige login; isso está informado no link e na busca |
| Card de verificação | `/cliente/explorar?verified=on`, filtro real, exige login |
| Profissional encontrado | `/p/{slug}`, perfil público existente |
| Começar agora | `/cadastro` |
| Encontrar profissionais | `#busca` |
| Oferecer serviços | `/cadastro/decoradora`, fluxo profissional existente |
| Privacidade / Termos | `/privacidade` / `/termos` |

Não existe busca pública global no banco atual, e o login não preserva filtros.
Para manter banco e autenticação intactos, a landing usa a busca regional
pública existente. Serviço sozinho pede a cidade; cidade sozinha prepara os
destinos das categorias daquela região. Não há resultados fingidos nem promessa
de continuidade automática de filtros após o login.

`Fotógrafos` + `Assis` resolve `/fotografos/assis-sp`. Nomes de município ambíguos
pedem UF, sem adivinhar. Os municípios são um snapshot local do repositório
[kelvins/municipios-brasileiros](https://github.com/kelvins/municipios-brasileiros),
derivado do IBGE. Foram preservados apenas cidade e UF, 5.571 entradas, 123.273 B
(32.067 B gzip). A licença MIT original está junto do JSON em `public/data/`.
A API oficial do IBGE não respondeu durante a obtenção; não é consultada no browser.

## Categorias e dados reais

Os grupos visuais referenciam os IDs existentes: `decorator`, `buffet`,
`photographer` + `filmmaker`, `venue`, `band` + `dj`, `ceremonial`.
Não foram criadas categorias no banco. O autocomplete inclui o catálogo existente.

A tabela de categorias não permite SELECT anônimo. Visitantes sem sessão não
fazem essa consulta: recebem somente metadados de navegação gerados das migrations
existentes. Com sessão, tenta-se ler as categorias ativas ao vivo, sob RLS, com
fallback no mesmo snapshot. O teste compara o snapshot com o catálogo criado
pelas migrations. Para atualizá-lo: `node scripts/snapshot-landing-catalog.mjs`.
Isso é uma limitação da navegação anônima: mudanças administrativas posteriores
exigem atualizar o snapshot para os visitantes sem sessão.

Os resultados não usam esse snapshot como fonte de profissionais. Usam
`decpro_public_local_page` por meio de `localProviders`, com a regra central
`decpro_visible_provider` e o consentimento adicional `public_discovery` já
exigido pelas páginas anônimas. Um perfil publicado somente para clientes
autenticados continua acessível apenas no marketplace autenticado. Não há
service role na landing nem bypass de RLS. Contatos privados não são expostos.

## Responsividade e performance

Desktop: foto à direita, conteúdo à esquerda, busca horizontal, seis categorias
em uma linha nas telas maiores; grade adaptada em tablet. Mobile: foto no topo,
busca empilhada, botão amplo, seis atalhos em grade, cards em duas colunas,
menu nativo com fechamento por link/Escape, foco visível e áreas de toque adequadas.

`next/image` em todas as fotos, `sizes` por contexto, preload apenas no hero e
lazy loading abaixo da dobra. Componentes de conteúdo permanecem no servidor;
apenas busca e menu são interativos. A lista de municípios é buscada localmente
sob demanda, com uma requisição compartilhada por documento. Não há consulta
Supabase ao abrir a landing anônima, nem requests externos de imagem em runtime.
Uma busca pública usa uma RPC regional, ou duas para os grupos de dois serviços.

## Arquivos

- `src/app/page.tsx`, `src/app/landing.module.css`.
- `src/components/landing/header.tsx`, `menu.tsx`, `sections.tsx`,
  `category-visuals.ts`, `catalog.ts`, `catalog-data.ts`, `catalog-snapshot.json`,
  `search.tsx`, `search-results.tsx`.
- Nove WebP e `line-flourish.svg` em `public/images/landing/`.
- `public/data/landing-cities.json`, `public/data/landing-cities.LICENSE.txt`.
- `tests/landing-reference.test.mjs`.
- `scripts/snapshot-landing-catalog.mjs`, `scripts/landing-audit-fixture.mjs`,
  `scripts/audit-landing-reference.mjs`.
- Este relatório e evidências em `docs/audits/landing-reference/`.

## Validação

Evidências e logs estão no diretório de auditoria. O ensaio usa Next em produção
local e Chrome real, com Supabase interceptado para PostgreSQL local com RLS.
A autenticação usada para conferir o destino privado é simulada. Não é uma
certificação do Supabase ou de um deployment remoto.

Foram verificadas as larguras 1440, 1280, 1024, 768, 430, 390, 375 e 360, além
de navegação, teclado/foco, anchors, login/cadastro, busca regional, agrupamentos,
perfil real, serviço/cidade isolados, UF ambígua, categoria inválida, vazio/erro,
menu mobile, CTAs e entrada no Explorar com/sem sessão. Não houve alteração no
Supabase remoto ou deploy.

Resultado final: **480 testes na suíte completa**, incluindo os **20 relacionados
à landing/prévias**; **8 tamanhos e 27 verificações no Chrome**, sem erros no
browser. Maior CLS observado: **0,000584**. Lint sem erros/avisos; build concluído
com o aviso já existente de fallback de `Google Sans Flex`.

[Galeria de capturas](audits/landing-reference/index.html) ·
[Relatório do navegador](audits/landing-reference/report.json) ·
[Desktop completo](audits/landing-reference/1440-full.png) ·
[Mobile completo](audits/landing-reference/390-full.png).
