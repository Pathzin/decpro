# Marketplace: catálogo dinâmico de categorias

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Implementação local de 12/10/2026. Nenhuma migration foi aplicada ao Supabase remoto e nenhum deploy foi feito.

## Aplicação manual

Revisar e aplicar **somente** `supabase/migrations/202610120006_decpro_marketplace_categories.sql`, depois das migrations até `202610120005_decpro_rpc_hardening.sql`. O código novo depende desses campos e RPCs: coordenar a aplicação da migration antes da publicação do código. As migrations anteriores não foram alteradas nesta tarefa.

A migration é aditiva e reexecutável: usa colunas/índices condicionais, recria somente suas funções/triggers e inicializa apresentação legada apenas uma vez. A repetição não restaura ícone, ordem, destaque ou ativação escolhidos pela administração. Não remove categorias nem seus vínculos com providers, serviços, contratos ou eventos.

## Fonte oficial

`provider_categories` é o catálogo. Campos: `id`, `name` original, `display_name` opcional, `slug` canônico, `seo_slug` original, `aliases`, `icon`, `sort_order`, `active`, `is_featured`, `description`. O nome apresentado é `display_name || name`.

IDs, nomes originais e slugs SEO já existentes foram preservados. O campo de apresentação permite chamar a categoria legada “Lugares” de “Chácaras e Salões” sem alterar identidades históricas. O catálogo possui as **20 categorias solicitadas e “Outros”**, preservada da base inicial, totalizando 21 em uma base sem personalizações anteriores.

| Apresentação | ID preservado ou novo | Slug canônico |
|---|---|---|
| Decoradoras | decorator | decoradoras |
| Fotógrafos | photographer | fotografos |
| Filmmakers | filmmaker | filmmakers |
| Floriculturas | florist | floriculturas |
| Chácaras e Salões | venue | chacaras-saloes |
| Locação de Mesas e Cadeiras | furniture_rental | locacao-mesas-cadeiras |
| Locação de Carros | car_rental | locacao-carros |
| Cozinheiros | cooks | cozinheiros |
| Doces e Confeitaria | sweets | doces-confeitaria |
| Vestidos e Ternos | formalwear | vestidos-ternos |
| Maquiagem | makeup | maquiagem |
| Cabeleireiros | hairdressers | cabeleireiros |
| Buffet | buffet | buffet |
| DJ | dj | dj |
| Iluminação | lighting | iluminacao |
| Cerimonialista | ceremonial | cerimonialista |
| Banda | band | banda |
| Convites | invitations | convites |
| Segurança | security | seguranca |
| Bartender | bartender | bartender |
| Outros, legada | other | other |

As oito equivalências conhecidas são reaproveitadas. Um slug ou nome já cadastrado tem preferência sobre inserção. Nenhum catálogo personalizado é apagado. `slug` é único; outro registro não pode tomar um slug ou alias legado existente. `/cliente/lugares` redireciona para `/cliente/chacaras-saloes` preservando os parâmetros. `/espacos/[region]` continua atendido com canonical no endereço atual. Slugs canônicos têm prioridade sobre termos de busca em aliases.

## Descoberta e administração

O array de cinco categorias em `src/lib/marketplace/data.ts`, sua whitelist na rota da cliente, os cinco links da sidebar e a condição específica de Decoradoras no editor/RPC foram removidos. Texto institucional dirigido a decoradoras continua sendo conteúdo da marca, sem controlar a descoberta.

`loadCategories` lê todas as páginas de 200 registros, ordenadas por `sort_order,id`, sem limite silencioso de 100 ou 1.000 categorias. `/cliente/explorar`, painel inicial, cadastro, Assist, Novo Evento, templates e contratos usam esse catálogo. O perfil e os DTOs de ranking/comparação/SEO usam o nome de apresentação. A landing também usa a categoria associada, sem listas de categorias.

Administração em `/sitedoamor/categorias`: criar/editar nome apresentado, slug, ícone, posição, ativo, destaque, descrição e aliases. O RPC exige o desafio administrativo existente. Novos registros ficam automaticamente disponíveis nas mesmas telas e rotas. Um nome de ícone não reconhecido recebe o SVG genérico; não impede a exibição.

O painel inicial apresenta os destaques configurados no banco, com “Ver todas as categorias”. Explorar apresenta todas as categorias ativas em cards compactos: quatro colunas em desktop, três em tablet e duas no celular. A sidebar mantém sete entradas principais, além de Assist, Site do evento, Propostas e Seus dados. Nenhuma entrada é acrescentada por categoria.

## Profissionais: limitação explícita

A arquitetura atual possui **uma categoria principal por `provider_profiles.category_id`**. Não existe associação segura para múltiplas categorias por perfil. Isso foi mantido e explicado no formulário. Uma empresa não pode selecionar simultaneamente Buffet, Bartender e Doces neste modelo; múltiplas categorias exigem evolução própria do esquema, ranking, orçamento e contratos. Não foram criados perfis duplicados para contornar a limitação.

A seleção agora permite qualquer categoria ativa para perfis vinculados a organizações ou independentes. Categorias inativas existentes podem ser mantidas em edição, mas não selecionadas para novos vínculos. As regras anteriores de identidade, proprietário, acesso administrativo e tenant foram preservadas.

## Marketplace, filtros e busca

Os entrypoints atuais de descoberta, recomendações e Assist delegam ao mesmo `decpro_rank_catalog_providers`, derivado da versão vigente do ranking. `decpro_rank_providers` conserva sua assinatura para recomendações, Assist e clientes legados. O novo RPC autenticado `decpro_discover_catalog_providers` acrescenta nota mínima e perfil verificado. A função interna não possui EXECUTE para os papéis de API.

Ordem, parcerias, região atendida, calendário, capacidade, orçamento restante, reputação, amostra real de avaliações e completude continuam com as regras existentes. Não há ranking separado por categoria. Nota desconhecida não atende a um filtro de avaliação mínima; selo não aprovado não atende ao filtro de verificação.

Busca simples sem acentos encontra profissional, empresa, categoria, nome de exibição, slug, descrição e aliases. “salão” e “salao” encontram Chácaras e Salões; “cadeiras” encontra Locação de Mesas e Cadeiras. A busca no catálogo e a busca de providers usam os mesmos dados, sem catálogo fixo no JavaScript.

Favoritos, comparação de até quatro providers, portfólio, conversa e solicitação de orçamento continuam genéricos. Valores, disponibilidade, avaliações e contatos não publicados não são inventados. O estado vazio informa: “Ainda não encontramos profissionais dessa categoria na sua região.” A infraestrutura existente não calcula cidades próximas por distância; não foi criado um botão com proximidade fictícia. A região pode ser alterada pelos filtros já existentes.

## Evento e SEO

Novo Evento lê todas as categorias ativas, preservando Sim, Não, Ainda avaliando e Não preciso. A finalização usa o mesmo catálogo no servidor. Sugestões são apresentadas para serviços pendentes/em avaliação, e os links do resumo continuam limitados a essas necessidades; serviços definidos e não necessários não geram novas sugestões. Histórico de serviços inativos não é apagado.

SEO local continua em `/[category]/[region]`, com slugs do catálogo e aliases legados. Sitemap deriva os endereços do banco. Menos de três providers públicos elegíveis mantém `noindex`; consentimento para descoberta pública, RLS e os DTOs públicos anteriores foram preservados.

## Evidência de validação

- Suíte completa: 396 testes aprovados (380 anteriores e 16 novos).
- Os novos testes exercitam SQL real no PostgreSQL local PGlite: catálogo inicial, equivalências, reexecução, duplicatas, futuras categorias, inatividade, cadastro/tenant, filtros, busca, favoritos, comparação, evento, recomendações, SEO/sitemap e permissões. PGlite serializa queries; estes testes não substituem uma prova de concorrência multiconexão.
- UI usa componentes reais com fixtures isoladas do catálogo local; não utiliza sessão autenticada ou escrita remota.
- 42 verificações: sete telas × 1440, 1280, 1024, 768, 390 e 360 px. Sem overflow horizontal ou nomes cortados nos cards. Menu móvel aberto também verificado. Chrome local; Safari/Firefox não foram executados.
- Capturas, fontes Rufina/Google Sans Flex e medidas: `docs/audits/marketplace-categories/responsive.json` e PNGs na mesma pasta.
- Lint: zero erros e zero avisos. Build: aprovado, código de saída 0. O Next/Turbopack emite um aviso sobre as métricas do fallback de Google Sans Flex; a fonte principal foi carregada e verificada no navegador. A configuração existente já utiliza `adjustFontFallback: false`.
- Comandos: `npm run test`, `npm run lint`, `npm run build`, `AUDIT_ORIGIN=http://127.0.0.1:3109 node scripts/audit-category-ui.mjs`.

O catálogo e suas integrações dependem da aplicação manual da migration. Não houve deploy nem execução no Supabase remoto.
