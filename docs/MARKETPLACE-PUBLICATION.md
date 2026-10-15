# Publicação no marketplace — 14/10/2026

## Causas reproduzidas

Um fotógrafo `active=true`, com organização ativa, categoria válida e preço de
R$ 2.500 não aparecia para um cliente com data de evento e orçamento de R$ 1.000.
A aplicação e as RPCs ativavam orçamento e disponibilidade implicitamente.
Uma agenda não configurada retorna corretamente `unknown`; o filtro automático
exigia `available` e eliminava o perfil. O filtro automático de orçamento também
o eliminava independentemente disso.

Além disso, `Cândido Mota` e `Candido Mota` não correspondiam nas comparações
regionais do ranking. A função central de visibilidade também não verificava
categoria ativa, embora o catálogo verificasse, causando divergência com a RLS
do perfil e das imagens.

## Correção e fonte oficial

O toggle existente persiste `provider_profiles.active` pelo RPC autorizado
`decpro_save_provider`. Não existe um novo campo de publicação.

`decpro_visible_provider` continua sendo a regra única: perfil ativo, dados de
apresentação obrigatórios preenchidos, categoria ativa e organização ativa, ou
perfil independente vinculado a um proprietário. Permissões, RLS, contatos
privados, verificação de identidade e regras de reservas foram preservados.
`public_discovery` continua sendo uma autorização adicional para descoberta
anônima na internet, separada do marketplace de clientes autenticados.

O catálogo, sua prévia e as recomendações continuam usando
`decpro_rank_catalog_providers`. Cidade base e regiões existentes em
`provider_service_areas` são comparadas com normalização de acentos, Unicode,
espaços e caixa, sem reescrever os dados salvos. Os filtros de orçamento e
disponibilidade continuam funcionando quando explicitamente ativados.

A aplicação compartilha `discoveryFilters` entre consulta, controles de filtro
e links de prévia. Limpar cidade/UF não restaura implicitamente a região do
cliente. Não houve redesign nem criação de dados de produto.

Consumidores: `/cliente/explorar`, busca, listagem completa, prévias,
`/cliente/[categoria]`, `/cliente/explorar/[categoria]`, favoritos, perfil de
profissional e recomendações de eventos. A Home `/cliente` atualmente não tem
blocos de profissionais; não foram acrescentados cards ou registros fictícios.
Perfis públicos e páginas regionais anônimas herdam a regra central e mantêm
sua autorização adicional de descoberta pública.

## Cache e sessões

Não foi encontrado cache persistente de resultados do catálogo: o layout raiz
é dinâmico e React `cache` deduplica consultas dentro da requisição. A remoção
de portfólio não invalidava `/cliente`; isso foi corrigido. As mutações de perfil,
apresentação e imagens agora compartilham a invalidação dos mesmos consumidores,
incluindo perfil anônimo e páginas regionais. Não foi adicionado reload forçado.

Servidor e browser usam `NEXT_PUBLIC_SUPABASE_URL` e a mesma chave pública.
O host configurado localmente é `ounnmgwgiwdvsktuhmqr.supabase.co`.
Não é possível atestar a configuração de um deployment externo sem sua URL.
A leitura remota de diagnóstico foi recusada com HTTP 403 / PostgreSQL 42501;
o registro específico relatado pelo usuário não foi inspecionado.

## Arquivos desta correção

- `src/lib/marketplace/data.ts`
- `src/lib/marketplace/discovery-filters.ts`
- `src/components/marketplace/provider-filters.tsx`
- `src/components/marketplace/date-filter.tsx`
- `src/components/marketplace/budget-filter.tsx`
- `src/components/marketplace/providers.tsx`
- `src/app/provider-actions.ts`
- `supabase/migrations/202610140003_decpro_marketplace_publication.sql`
- `tests/marketplace-publication.test.mjs`
- `tests/trust-availability.test.mjs` — preservado e atualizado para filtro explícito
- `scripts/audit-marketplace-publication.mjs`
- `scripts/publication-fetch-adapter.cjs` — transporte exclusivo de QA
- Este relatório e evidências em `docs/audits/marketplace-publication/`.

## Validação e limites

- Suíte completa: 469 testes passaram antes do último ajuste de preservação
  dos filtros nos links de prévia. Após esse ajuste, passaram 83 testes
  relacionados, incluindo nove testes novos de publicação/regressão.
- Chrome/Next em produção local: 17 verificações passaram com sessão profissional
  normal, cliente em contexto anônimo e novo contexto anônimo independente.
  Server Actions, Sharp, persistência e RLS foram executados contra PostgreSQL
  local. O transporte de autenticação é simulado; nenhuma credencial real de
  usuário foi usada.
- Testados pela tela: publicar fotógrafo, avatar, portfólio, um único card em
  prévia de dois espaços, Explorar, duas URLs de categoria, busca, categoria
  diferente, cidade compatível/incompatível, região atendida após salvar,
  visibilidade OFF/ON, navegação App Router, F5, nova sessão e imagens assinadas
  carregadas na conta cliente.
- Lint e build passaram. Nenhuma migration foi aplicada no Supabase remoto e
  não houve deploy.

Aplicar manualmente **somente a nova migration desta correção**,
`202610140003_decpro_marketplace_publication.sql`, depois de confirmar que
`202610140002` e suas dependências já estão aplicadas. Migrations antigas não
foram editadas. A nova migration não altera dados, capacidade ou reservas.
