# DecPro 2.0 — etapa 02/04

Implementação e validação locais em 20/10/2026. Sem commit, push, deploy, execução de migration remota, alteração de configuração de produção ou criação de dados no Supabase remoto. Fixtures de teste são efêmeras e identificadas como QA.

## 1. Revisão da migration pendente da etapa 01

`202610200001_decpro_public_discovery.sql` foi lida e permaneceu **inalterada**, inclusive seu hash registrado antes desta etapa. A cadeia completa de migrations locais compilou e foi exercitada em PostgreSQL isolado. O estado do banco remoto não foi consultado.

| Critério | Resultado |
| --- | --- |
| Compatibilidade | Usa funções/colunas existentes após `202610170005`; preserva assinatura, defaults, OID e ACL de `decpro_public_search` por `CREATE OR REPLACE` |
| Publicação | Continua exigindo `public_discovery` e o predicado canônico `decpro_visible_provider`; retorna o mesmo DTO público |
| RLS e permissões | Não altera políticas ou grants de tabela; nova RPC é concedida somente a `anon`/`authenticated`, com `PUBLIC`/`service_role` revogados; `SECURITY DEFINER` usa `search_path=''` |
| Segurança da busca | Limites de entrada, UF/sort permitidos, quota existente e valores parametrizados; não executa SQL construído com texto do usuário |
| Perda de dados | Não contém DML sobre dados existentes, exclusões, recriação de tabelas ou mudanças de publicação; todo o script é transacional |
| Reexecução | É migration de aplicação única. Se a nova função já existir, `CREATE FUNCTION` aborta; não se deve reaplicar ou remover funções para forçar execução |
| Índices | Reutiliza índices de categoria/ativo/preço, áreas e ordenação de portfólio. Normalização por substring e ordenação global não são cobertas integralmente por B-tree; não foram criados índices especulativos |

**Parecer:** adequada para revisão e execução manual pelo responsável pelo banco, na ordem e com os pré-requisitos declarados. Não foi identificado risco de perda de dados no script local. Isso não comprova compatibilidade com alterações manuais desconhecidas do banco remoto nem substitui a conferência de sua versão/histórico pelo operador. Não foi aplicada por esta tarefa.

Foi acrescentado um ensaio isolado com **5.000 fornecedores**, sem alterar a migration. Busca geral, serviço/região, última página e vazio retornaram totais corretos e até 12 linhas. Três medições por cenário ficaram entre **1.921 e 2.189 ms no PGlite/WASM local**. Não representam latência do Supabase em produção. O relatório registra os índices encontrados; uma medição no ambiente de homologação ainda é necessária para definir SLA ou justificar novos índices.

Evidências: [capacidade](audits/decpro2-02/discovery-capacity.json), [estado inicial](audits/decpro2-02/baseline.json) e [conferência da etapa 01](audits/decpro2-02/stage01-review.json).

## 2. Confirmação da etapa 01 e módulos reaproveitados

Os arquivos da etapa 01 foram conferidos contra o relatório, `git status`, `git diff` e os arquivos novos ainda sem commit. A busca com filtros/ordenação/paginação, validação de coordenadas e separação pública/privada no proxy estão efetivamente no código. A suíte anterior permanece no projeto.

Proxy, API de localização, página `/buscar`, helpers de pesquisa, página regional, migration pendente e testes da etapa 01 conservaram seus hashes. Três arquivos dessa etapa foram estendidos: destino após login aceita a rota exata de orçamento; componente público foi separado em card/visão de perfil; CSS recebeu classes específicas para texto e serviços. Alterações anteriores de landing/footer foram preservadas.

| Módulo existente | Reutilização nesta etapa |
| --- | --- |
| Perfis/publicação | `provider_profiles`, predicado canônico, DTO público, permissões de contato e selos emitidos pelo fluxo de verificação |
| Categorias | `provider_category_capabilities`, campos dinâmicos, `ServiceFields` e validador SQL da categoria |
| Mídia | Upload autorizado, Sharp/WebP original até 1600 px e thumbnail até 640 px, legendas, ordem, capa e paginação já existentes |
| Comercial | Mesmas `supplier_requests`, chaves idempotentes, leads, conversas, quota de escrita, notificações e RPC de solicitação |
| Propostas | Mesmas versões imutáveis, valores/condições, aceite e controle por cliente/organização |
| Contratos | Mesmo contrato vinculado à proposta aceita, documento congelado, assinaturas, pagamentos e informações financeiras |
| Cliente | Mesmo dashboard, favoritos, comparação, planejamento, convidados/mesas, gastos, conversas e shell mobile |
| Identidade | Mesmos guards de cliente/profissional/workspace; mesma allowlist contra redirecionamento externo |

Não foram criados módulos paralelos de CRM, conversa, proposta, contrato, favoritos ou planejamento.

## 3. Melhorias implementadas

### Perfis profissionais

- Serviços/pacotes opcionais com nome, descrição e preço opcional. Até 12 itens, com limites de texto/JSON e validação no banco. Ausência de preço continua identificada como “sob consulta”.
- Detalhes públicos específicos da categoria, preenchidos explicitamente pelo profissional. Nenhum campo é importado de eventos, propostas ou documentos privados. Rótulos são preservados com o conteúdo publicado; detalhes incompatíveis ficam ocultos após mudança de categoria.
- Edição com guarda de categoria no servidor e reinicialização do formulário quando a categoria muda. Uma aba desatualizada não pode republicar valores sob outra categoria silenciosamente.
- Editor adicional dentro da aba de apresentação existente, com confirmação de salvamento, bloqueio durante envio e manutenção dos valores após erro. Se a migration estiver ausente, mostra pendência e mantém os outros controles do perfil disponíveis.
- Perfil público mostra preço inicial já salvo, serviços, áreas atendidas sem repetição e CTAs de conversa/orçamento. O CTA direto de orçamento é habilitado pelo DTO somente para fornecedor compatível com o fluxo comercial existente.
- Galeria usa thumbnails otimizadas com carregamento preguiçoso, legenda e acesso à imagem maior. Mantém ordem/paginação existentes e informa galeria vazia. Foi corrigido um campo oculto de upload que escapava da área rolável quando havia muitas fotos.
- Metadata e renderização usam a mesma página de portfólio; páginas adicionais não são indexadas separadamente. Canonical, Open Graph, JSON-LD real e regras de verificação/avaliações foram preservados.

### Captação e conversão

- Solicitação valida comprimentos sem truncar silenciosamente a intenção, UF, data, convidados, orçamento e estrutura/tamanho dos detalhes. A categoria continua sendo validada no banco usando o fornecedor real.
- Formulário preserva valores no erro, informa carregamento e redireciona o sucesso para acompanhamento. A mesma chave de requisição, guarda de envio e idempotência SQL evitam duplicar o envio; a quota existente permanece aplicada a novos envios.
- Intenção exata do fornecedor/orçamento é mantida após login, criação e conclusão do cadastro de cliente. URLs externas e caminhos não permitidos são rejeitados pela mesma allowlist.
- Proposta aceita mostra o contrato existente quando já foi criado. A leitura é limitada às propostas da página e explicitamente ao UUID do cliente, sob a RLS existente. Antes, a interface sempre dizia “Contrato pendente”. O documento continua usando a versão aceita, inclusive seu título congelado.

### Experiência do cliente

- Nova rota `/cliente/solicitacoes`, ligada ao menu e ao dashboard existente: enviados, lidos, proposta publicada e contrato vinculado, com acesso à conversa correspondente.
- Painel recente carrega em `Suspense` sem substituir resumo financeiro, planejamento ou conversas do dashboard. A listagem pagina 12 solicitações por vez e nunca expõe notas internas, valores de rascunho, documentos, dados de outro cliente ou IDs internos de organização/lead.
- Falta de migration ou erro de leitura é exibido como indisponibilidade, com caminhos existentes para conversas/propostas; nunca se transforma em um falso estado de “nenhuma solicitação”.
- Trocar região preserva os demais filtros de descoberta e reinicia a página. Fora da descoberta, o controle abre a exploração. Links para propostas não recebem mais `state=SP`, que era interpretado indevidamente como status da proposta.
- Favoritos, comparação, notificações, contratos, gastos, convidados e mesas mantêm seus fluxos existentes. Cores, fontes, cards, shell e navegação mobile foram reutilizados.

## 4. Novas migrations locais, não executadas remotamente

| Arquivo | Mudança e proteção |
| --- | --- |
| `202610200002_decpro_public_services.sql` | Adiciona dois campos JSON públicos vazios em `provider_profiles`; leitura/edição por RPC com `decpro_manage_provider`; preço/categoria/schema validados; estende somente `decpro_public_profile`, preservando a composição original privada e sua única quota; não altera RLS ou dados anteriores |
| `202610200003_decpro_client_requests.sql` | Reutiliza solicitações/leads/conversas/propostas/contratos; nova RPC exige cliente ativo e filtra pelo `auth.uid()`; propostas exigem snapshot publicado; índice para solicitações por cliente/data/ID; sem tabela nova ou alteração de RLS |

Ordem manual prevista: `202610170005` → `202610200001` → `202610200002` → `202610200003`. As adições de colunas/índice podem adquirir locks durante aplicação; devem seguir o procedimento operacional habitual do responsável pelo banco. Nenhuma migration histórica foi editada ou reaplicada.

## 5. Arquivos desta etapa

Além das duas migrations acima e deste relatório:

- `src/app/p/[slug]/page.tsx`
- `src/components/growth/public-profile-view.tsx` (novo), `public-provider.tsx`, `growth.module.css`
- `src/lib/growth/types.ts`
- `src/lib/marketplace/public-services.ts` (novo)
- `src/app/public-services-actions.ts` (novo)
- `src/components/marketplace/public-services-editor.tsx` e `public-services-form.tsx` (novos)
- `src/components/marketplace/provider-editor-data.tsx`, `public-profile-editor.tsx`, `profile-editor.module.css`
- `src/app/comercial/actions.ts`
- `src/lib/commercial/request-input.ts` e `client-requests.ts` (novos), `data.ts`, `types.ts`
- `src/components/commercial/client-requests.tsx` e `proposal-contract-link.tsx` (novos), `proposal-list.tsx`, `navigation.tsx`
- `src/app/cliente/solicitacoes/page.tsx` e `loading.tsx` (novos)
- `src/app/cliente/profissionais/[id]/solicitar-orcamento/page.tsx`
- `src/app/cliente/propostas/[id]/page.tsx`
- `src/app/cliente/page.tsx`, `src/components/marketplace/client-dashboard.tsx`
- `src/components/marketplace/portal-shell.tsx`, `src/lib/marketplace/portal-navigation.ts`
- `src/app/entrar/page.tsx`, `src/app/cadastro/cliente/page.tsx`, `src/app/cadastro/cliente/actions.ts`
- `src/lib/landing-destination.ts`
- `tests/profiles-conversion-v2.test.mjs` (novo)
- `scripts/audit-discovery-capacity.mjs` e `audit-profiles-conversion-v2.mjs` (novos), `landing-audit-fixture.mjs` (adaptador local)
- `docs/audits/decpro2-02/` (evidências desta etapa)

## 6. Validação

| Verificação | Resultado |
| --- | --- |
| Suíte nova | 17 testes: publicação/categorias/preços/ACL, troca de categoria, privacidade, idempotência, quota, estados/paginação, validação, contratos, URLs e cadastro |
| `npm test` | 719 testes passaram, zero falhas |
| `npm run lint` | Sem erros ou avisos |
| `npm run build` | Passou com TypeScript; permanece o aviso de métricas de fallback da fonte Google Sans Flex |
| `git diff --check` | Passou; migrations históricas e a migration pendente da etapa 01 permanecem intactas |
| Navegador | Chrome e Next de produção com banco PostgreSQL isolado e Auth sintético; perfis/solicitações em 1440, 1024, 768, 430, 390 e 360 px, editor em 1440/390 px |
| Fluxos reais locais | Galeria paginada, CTA/login/cadastro, envio duplo com uma única solicitação, conversa, acompanhamento, proposta/contrato existente, dashboard e edição autorizada dos serviços |
| Responsividade | Sem rolagem horizontal ou elementos HTML interativos aninhados inválidos nas 14 capturas; zero erros de console |
| Capacidade | 5 mil perfis no banco isolado; totais, ordenação e páginas limitadas corretos; métricas e limites documentados acima |

Logs: [testes](audits/decpro2-02/tests.log), [lint](audits/decpro2-02/lint.log), [build](audits/decpro2-02/build.log). Navegador: [relatório](audits/decpro2-02/browser/report.json), [perfil desktop](audits/decpro2-02/browser/public-profile-1440.png), [perfil mobile](audits/decpro2-02/browser/public-profile-390.png), [solicitações mobile](audits/decpro2-02/browser/client-requests-390.png) e [editor mobile](audits/decpro2-02/browser/services-editor-390.png).

## 7. Pendências e riscos restantes

1. As três migrations de 20/10 aguardam revisão/aplicação manual. Até isso ocorrer, a busca mantém sua compatibilidade anterior; novos serviços e acompanhamento informam a indisponibilidade. A implementação não pressupõe que arquivos locais já estejam instalados remotamente.
2. Permissões, credenciais, configurações de confirmação de e-mail, Storage e histórico de migrations do Supabase publicado não foram inspecionados. A validação local não certifica esse estado externo. Nenhuma mensagem, conta ou registro de cliente real foi criado para testar.
3. O ensaio de 5 mil fornecedores comprova funcionamento e limites de retorno, sem prometer um SLA. A busca normalizada ainda examina candidatos; índices adicionais dependem de planos e medições em homologação.
4. Permanecem os cinco alertas de dependências de desenvolvimento registrados na etapa 01. `package.json` e lockfile não foram alterados, nem foi forçado downgrade do ESLint/Next. Não houve nova consulta externa de dependências nesta etapa.
5. O fluxo comercial continua com sua regra existente: orçamento/proposta pelo sistema requer fornecedor com organização. Profissional independente mantém contato e conversa; não foi improvisado um fluxo paralelo de proposta ou cobrança.
