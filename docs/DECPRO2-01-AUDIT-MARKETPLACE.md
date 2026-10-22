# DecPro 2.0 — etapa 01/04

Auditoria e implementação local em 20/10/2026. Nenhum commit, push, deploy ou comando contra o banco remoto. As alterações anteriores da landing/footer foram preservadas.

## 1. Arquitetura e funcionalidades existentes

Inventário em [architecture.json](audits/decpro2-01/architecture.json): 116 páginas, 10 route handlers, 5 layouts, 27 arquivos de server actions, 51 arquivos de teste e 43 migrations locais, incluindo a nova desta etapa. A presença de um arquivo de migration não comprova sua aplicação remota.

| Área | Encontrado e reutilizado | Limites observados |
| --- | --- | --- |
| Aplicação | Next 16.3.8/App Router, React 19.2.8, TypeScript, CSS Modules e tokens DecPro | Guias locais de autenticação/metadata do Next consultados antes das alterações |
| Identidade/sessão | Supabase SSR; `getUser()` e `decpro_account_access` no servidor; proxy usa claims como bloqueio inicial | O proxy não substitui autorização nas páginas, actions e RPCs |
| Cliente/profissional | `clientIdentity`, `providerIdentity`, propriedade de perfil e workspace ativo | A seleção atual de workspace toma a primeira associação ordenada; não foi criado um seletor multiempresa |
| Administração | Login explícito vinculado à sessão, cookie HMAC/HttpOnly, desafio administrativo no banco e desafio sensível separado | Configuração e validade das credenciais remotas não foram inspecionadas |
| Dados | RPCs com autorização e `search_path` restrito; RLS/ACL, DTO público separado, controles de encerramento de contas | Validação das migrations em PostgreSQL local isolado; não é certificação da instalação remota |
| Marketplace | `/buscar`, `/p/[slug]`, `/[category]/[region]`, categorias reais, áreas atendidas, portfólio, confiança e imagens públicas controladas | Busca pública anterior consultava nome/empresa e tinha ordenação fixa |
| SEO | Metadata, canonical, sitemap, JSON-LD e critério existente de indexação regional | Busca com combinações arbitrárias de filtros permanece `noindex, follow` |
| Fluxos privados | Cadastro, favoritos, comparação, conversas, orçamentos/propostas, contratos/assinaturas, planejamento, eventos, sites e notificações | Reutilizados, sem reconstrução de módulos |
| Integrações | Geocodificação, assistência e notificações já possuem implementação | Dependem de configuração e serviços externos; não foram exercitados contra produção |

Perfis demonstrativos já existentes continuam sujeitos ao controle explícito da plataforma e à identificação visual correspondente. A nova busca não usa demonstrações como resultados: consulta somente perfis reais autorizados.

## 2. Problemas comprovados e correções

| Problema | Correção e evidência |
| --- | --- |
| Busca pública/regional ainda passava pela renovação de sessão | Rotas públicas dispensam cliente Auth no proxy. Teste com cookie antigo confirma ausência de chamada Auth; rotas privadas com formato regional continuam protegidas |
| Coordenadas numéricas fora dos limites chegavam à quota/geocodificação | `/api/location` rejeita valores não finitos e latitude/longitude fora de ±90/±180 antes desses serviços |
| Contato no perfil perdia o fornecedor durante o login | CTA passa `next` com UUID do perfil. Allowlist aceita apenas o destino interno exato e rejeita URL externa, caminho extra e UUID inválido |
| Busca sem serviço/categoria textual e sem ordenação global selecionável | Nova RPC combina termos normalizados, categoria, cidade e UF; ordena o conjunto antes de limitar a 12 resultados |
| Links/filtros não ofereciam refinamento e ordenação compartilháveis | Formulário GET, validação, limpar filtros, contagem, anterior/próxima e ligação da página regional para a busca |
| Falhas poderiam parecer ausência de fornecedores | Estados separados para indisponibilidade, filtros inválidos, nenhum resultado e página fora do intervalo |

Segurança preservada: seleção exige `public_discovery` e `decpro_visible_provider`; retorno usa exclusivamente `decpro_public_provider_dto`. Telefones e contatos continuam sujeitos às flags públicas. Nenhuma leitura anônima direta da tabela foi concedida. Não houve edição de política RLS ou de migration histórica.

## 3. Migration preparada, ainda pendente

[202610200001_decpro_public_discovery.sql](../supabase/migrations/202610200001_decpro_public_discovery.sql) precisa de revisão e aplicação manual após `202610170005`. Foi criada porque ordenar apenas os 12 itens de uma página no frontend não ordenaria o catálogo completo.

Ela adiciona `decpro_public_discovery` e mantém a assinatura, OID e privilégios da busca anterior, delegando ao mesmo mecanismo. Não cria tabelas, altera dados ou modifica RLS. Ordenações: nome A–Z/Z–A, menor/maior preço informado e mais recentes. Preços ausentes ficam por último. Desempates determinísticos usam nomes normalizados e UUID. Cidade/UF consultam sede ou áreas atendidas sem duplicar fornecedores.

Sem a nova RPC, a aplicação usa a busca legada somente quando o erro indica função ausente (`PGRST202`/`42883`). Informa que a pesquisa por serviço e as novas ordenações não estão disponíveis. Uma ordenação indisponível nunca é silenciosamente substituída; falha de permissão/transporte ou resposta inválida nunca aciona um resultado alternativo.

## 4. Arquivos desta etapa

- `src/proxy.ts` — separação das rotas públicas e privadas antes de inicializar Auth.
- `src/app/api/location/route.ts` — limites geográficos e valores finitos.
- `src/lib/landing-destination.ts` — destino de perfil com UUID na allowlist de login.
- `src/components/growth/public-provider.tsx` — preservação da intenção de contato.
- `src/app/buscar/page.tsx` — filtros, ordenação, navegação, metadata e estados reais.
- `src/lib/growth/search-params.ts` — validação e composição das URLs.
- `src/lib/growth/search.ts` — acesso anônimo à busca e compatibilidade com instalações anteriores.
- `src/components/growth/growth.module.css` — adaptação do formulário para desktop/tablet/mobile, mantendo tokens existentes.
- `src/app/[category]/[region]/page.tsx` — refinamento com categoria/cidade/UF preservadas.
- `supabase/migrations/202610200001_decpro_public_discovery.sql` — nova capacidade de busca, apenas local.
- `tests/public-marketplace-v2.test.mjs` — 13 testes adicionais.
- `scripts/landing-audit-fixture.mjs` — simulação isolada de instalação sem a nova RPC.
- `scripts/audit-public-marketplace-v2.mjs` — navegação real em Chrome/Next de produção com PostgreSQL isolado.
- Este relatório e `docs/audits/decpro2-01/` — inventário, auditorias e evidências visuais.

## 5. Validação executada

| Verificação | Resultado |
| --- | --- |
| `npm test` | 702 testes passaram; zero falhas |
| Nova suíte `public-marketplace-v2.test.mjs` | 13/13 passaram: SQL real local, publicação, privacidade, combinações, ordenação/paginação, validação, compatibilidade, proxy e contato |
| Suítes relacionadas | 63/63 passaram antes da execução completa |
| `npm run lint` | Passou, sem erros ou avisos |
| `npm run build` | Passou com TypeScript; aviso de fallback da fonte Google Sans Flex, sem bloqueio da build |
| `git diff --check` | Passou; nenhuma migration histórica alterada |
| Chrome + Next de produção + PostgreSQL isolado | Passou em 1440, 1024, 768, 430, 390 e 360 px; nenhuma rolagem horizontal e zero erros de console |
| Navegação real | Busca por serviço com filtros, paginação ordenada, vazio, página excedida, perfil anônimo, contato/login, refinamento regional e instalação legada passaram |
| Scanner local de segredos | 1.935 arquivos; zero vazamentos, credenciais embutidas, segredos públicos ou arquivos de ambiente versionados; sem execução remota |
| `npm audit --omit=dev --json` | Zero vulnerabilidades de produção na consulta concluída |
| `npm audit --json` | Cinco alertas altos na cadeia de desenvolvimento do ESLint |

As telas e dados `V2 Estudio`/`QA Empresa` das evidências são fixtures efêmeras de teste. Não foram adicionados ao produto ou ao banco remoto. Evidências: [relatório do navegador](audits/decpro2-01/browser/report.json), [desktop](audits/decpro2-01/browser/search-1440.png), [mobile](audits/decpro2-01/browser/search-390.png), [scanner](audits/decpro2-01/security-scan.json) e [dependências](audits/decpro2-01/npm-audit.json).

## 6. Pendências, riscos e bloqueios

1. Aplicação manual da nova migration é necessária para ativar serviço e ordenações globais no banco usado pelo site. O estado remoto não foi consultado ou alterado.
2. A busca normalizada por termos foi testada funcionalmente, não sob volume de produção. Antes de escalar, medir planos/latência em ambiente apropriado; não foram inventados índices ou mudanças de estrutura sem evidência.
3. Os cinco alertas de desenvolvimento vêm de `braces` por `micromatch → fast-glob → @next/eslint-plugin-next → eslint-config-next`. A correção automática proposta pelo npm envolve downgrade de `eslint-config-next` para 14.2.35, incompatível com a base 16.3.8. Não foi executado `audit fix --force`; aguarda correção compatível dessa cadeia. Dependências e lockfile permanecem intactos.
4. Uma segunda tentativa de gravar a consulta de produção do npm foi rejeitada porque a revisão automática de aprovação atingiu o limite de uso. A consulta anterior foi concluída e retornou zero; o JSON persistido corresponde à auditoria completa, incluindo desenvolvimento.
5. Serviços externos, credenciais, permissões e histórico efetivamente instalados no Supabase remoto não são validados por esta execução local. Os testes reutilizam o schema e as migrations locais; não substituem homologação do ambiente publicado.
