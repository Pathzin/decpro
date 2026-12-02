# DecPro 2.0 — preparação para lançamento regional

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Auditoria local em **21/10/2026**, após leitura dos relatórios 01, 02 e 03. Estado remoto informado: migrations **202610200001–202610200004 pendentes**. Não houve aplicação remota, alteração de `.env`, instalação de dependências, commit, push ou deploy.

**Situação: A) pronto para homologação controlada do pacote local. B) ainda não está pronto para lançamento. GO de produção: NÃO.** A aplicação das migrations, contas reais, serviços, backup/restore e revisão jurídica ainda precisam das evidências descritas abaixo. A classificação A não significa que um ambiente remoto já esteja preparado ou aprovado.

## 1. Auditoria de SEO e melhorias implementadas

| Área | Encontrado / alteração real |
| --- | --- |
| Homepage | Mantidos título e identidade. Adicionados canonical absoluto, Open Graph, Twitter Card com imagem real da landing e JSON-LD `WebSite` com nonce CSP. Variantes com query ficam `noindex, follow`, apontando à homepage limpa. |
| Base de URLs | `metadataBase` usa a origem configurada, resolvendo o canonical relativo já existente de `/buscar`. Nenhum domínio foi inventado ou configurado nesta tarefa. |
| Perfis | Mantidas informações do DTO público, imagem pública, restrição de demos e `noindex` nas páginas adicionais do portfólio. Metadata social inclui `pt_BR`, marca e descrição da imagem. Metadata e conteúdo reutilizam o mesmo cache de requisição. |
| Categoria/cidade/UF | Reutilizada `/[category]/[region]`, incluindo `/fotografos/assis-sp`. O slug SEO do resultado real passa a alinhar canonical/breadcrumbs com o sitemap quando o slug de navegação difere. Não foi criada uma matriz de cidades ou categorias vazias. |
| Relevância regional | Preservada a regra existente: a primeira página regional só é indexável com pelo menos três fornecedores reais autorizados. Áreas atendidas continuam contando profissionais distintos. Uma região vazia permanece com estado vazio e `noindex`. |
| Breadcrumbs | Acrescentados links visíveis, nome acessível e página atual nos perfis e páginas regionais, acompanhados de `BreadcrumbList` baseado nos mesmos destinos. |
| Dados estruturados | Perfil usa `LocalBusiness` no lugar do tipo genérico `ProfessionalService` descontinuado. Categoria aparece como `knowsAbout`; removido `serviceType` do objeto de negócio. Avaliações continuam exclusivamente reais; sem rua, CEP, telefone privado, preços ou notas inventadas. |
| Sitemap | Mantida a RPC pública canônica, páginas de até 500 URLs e limite total. Adicionada validação da resposta, URL local permitida, completude de cada lote e deduplicação. Erros não viram sitemap vazio de sucesso. Perfis privados, páginas regionais sem oferta suficiente e sites não autorizados para indexação continuam fora. |
| Robots | Incluído o caminho administrativo real `/sitedoamor`. Geração dinâmica respeita a origem do ambiente em execução. Perfis/regiões continuam rastreáveis; sites de eventos mantêm a decisão explícita de privacidade/indexação existente. Robots não é mecanismo de autorização. |
| Ausência/404 | Perfis/categorias inexistentes interrompem também a metadata por `notFound()`. O Next pode iniciar um shell HTTP 200 antes de resolver a ausência de um recurso dinâmico; esse soft 404 deve conter `noindex`, sem schema de empresa. Rota sem correspondência tem 404 HTTP. Não foi desabilitado streaming globalmente. |

A alteração de schema segue a [definição oficial de ProfessionalService](https://schema.org/ProfessionalService) e o domínio de [serviceType](https://schema.org/serviceType). A marcação é construída e testada localmente; validação externa do domínio publicado e elegibilidade para resultados enriquecidos continuam na homologação. Não foram acrescentados endereço postal completo ou avaliações para satisfazer validadores, nem prometido posicionamento no Google.

Não há nova página isolada de categoria sem região. O caminho público já existente de categoria/cidade foi reutilizado, junto de busca, perfis e áreas reais de atendimento. Demos conservam sua identificação e não fornecem evidência de oferta regional real.

## 2. Melhorias visuais, performance e acessibilidade

- Cards públicos da busca/região e destaques da landing passam a solicitar a **thumbnail WebP já gerada pelo upload**. Perfil e ampliação continuam com a imagem maior; assets antigos e imagens demonstrativas preservam seus caminhos.
- Na amostra reproduzível, o mesmo otimizador Sharp do produto gerou **11.350 bytes** na imagem maior e **4.646 bytes** na miniatura: redução de **59% nos bytes**, não uma promessa de carregamento 59% mais rápido. Doze imagens equivalentes passam de 136.200 para 55.752 bytes.
- Foram acrescentados atalhos de teclado para o conteúdo da busca, perfil e página regional, com foco visível e alvos focáveis. Breadcrumbs quebram linha no mobile; paginação regional ganhou nome acessível e relações anterior/próxima.
- Paleta, fontes, logo, imagens aprovadas, demais seções e fluxos existentes foram preservados. O CSS adicional se limita a breadcrumbs e ao link de pular conteúdo, usando os tokens atuais.
- Permanecem as proteções CSP com nonce e `private, no-store`. Não foi introduzido cache compartilhado de HTML ou de DTO autorizado que atrasasse uma revogação de publicação.
- Imagens continuam com dimensões, carregamento preguiçoso em cards/portfólio e otimização do pipeline existente. Preferência por movimento reduzido e outlines existentes foram reaproveitados.

**Gargalos medidos, ainda a homologar:** a busca normalizada examina o conjunto elegível; a geração do sitemap repete a consulta completa a cada lote; imagens públicas fazem sua própria verificação de acesso, separada do cache da página. Não se retirou autorização, não se adicionaram índices especulativos e não se mudou SQL pendente para mascarar essas despesas. Medição no PostgreSQL/Supabase real deve orientar uma eventual migration incremental de desempenho.

## 3. Arquivos modificados nesta etapa

| Grupo | Arquivos |
| --- | --- |
| Metadata/SEO | `src/app/layout.tsx`; `src/app/page.tsx`; `src/app/p/[slug]/page.tsx`; `src/app/[category]/[region]/page.tsx`; `src/app/robots.ts`; `src/app/sitemap.ts`; `src/lib/growth/seo.ts` (novo); `src/lib/growth/links.ts`; `src/lib/growth/data.ts` |
| Navegação/imagens | `src/app/buscar/page.tsx`; `src/components/growth/public-breadcrumbs.tsx` (novo); `src/components/growth/public-profile-view.tsx`; `src/components/growth/public-provider.tsx`; `src/components/growth/growth.module.css`; `src/components/landing/featured-providers.tsx`; `src/lib/marketplace/demo.ts` |
| Testes | `tests/launch-readiness-v2.test.mjs` (novo, 13 testes); `tests/macrophase-ui.test.mjs` (carregamento do helper de metadata); `tests/provider-preview.test.mjs` (expectativa de thumbnail, preservando as outras verificações) |
| Ensaios | `scripts/audit-launch-browser.mjs`, `scripts/audit-launch-capacity.mjs`, `scripts/audit-launch-migrations.mjs` (novos); `scripts/landing-audit-fixture.mjs` (identificação de rota/prefetch nas chamadas de QA) |
| Operação | Este relatório; avisos de precedência em `docs/DEPLOYMENT.md` e `docs/PRODUCTION-RUNBOOK.md`, evitando reaplicar a sequência histórica de 20261012; `docs/audits/decpro2-04/` |

Nenhuma migration nova foi necessária nesta etapa. As quatro pendentes e as históricas não foram editadas. Alterações preexistentes das etapas anteriores permanecem no workspace; não são novas entregas desta etapa.

## 4. Resultados de testes e medições

### Verificações locais

| Verificação | Resultado |
| --- | --- |
| `npm test` | **745 testes passaram**, zero falhas/ignorados; inclui as suítes anteriores de autenticação, papéis, marketplace, favoritos, conversas, propostas, contratos, eventos, planejamento, acervo, financeiro, sites, Assist e admin |
| Novos testes | 13: canonical/social/locale, variantes da homepage, perfil/demo/portfólio, alias regional, vazio/404, schema, breadcrumbs, thumbnails, paginação/validação do sitemap, robots e oferta real autorizada em SQL |
| `npm run lint` | Passou, sem erros ou avisos |
| `npm run build` | Passou; exit code 0 registrado. Aviso conhecido de fallback da fonte Google Sans Flex, sem trocar a fonte aprovada |
| Preservação / diff | `git diff --check` passou; 51 arquivos protegidos conferidos por hash, incluindo todas as migrations, `.env.local`, dependências, configuração Next e tokens da identidade |
| Migrations isoladas | As quatro aplicadas em sequência e individualmente revertidas por rollback antes do commit; identidade/ACL das funções existentes e 146 políticas RLS preservadas no ensaio |
| Scanner local | 2.076 arquivos na execução: zero segredos encontrados, credenciais embutidas ou segredos públicos; nenhum acesso remoto nessa verificação |
| `npm audit --omit=dev --json` | Zero vulnerabilidades reportadas na consulta de produção desta etapa |
| `npm audit --json` | Cinco avisos altos na cadeia de desenvolvimento do ESLint, já conhecida; nenhuma instalação ou correção forçada |

O npm propõe correção incompatível com a linha atual, envolvendo `eslint-config-next` 14.2.35. Não foi feito downgrade de 16.3.8 nem `audit fix --force`. Antes do lançamento é necessário corrigir por versão compatível ou registrar avaliação e aceitação do risco do pipeline isolado.

### Ensaio representativo de 5 mil fornecedores

Método em [capacity.json](audits/decpro2-04/capacity.json): Node **24.19.0**, Windows x64, 24 CPUs lógicas, 16 GiB, PGlite/WASM, cadeia completa de migrations locais. **5.000 fornecedores QA**, sendo 4.500 públicos e 500 sem publicação, três categorias, duas sedes e 4.500 áreas de serviço, 5.000 itens de portfólio. Um cliente serializado; quatro amostras por cenário, primeira separada de três aquecidas. Dados efêmeros nunca enviados ao remoto.

| Cenário | Mediana aquecida local | Resultado validado |
| --- | ---: | --- |
| Busca geral A–Z | 1.859 ms | 4.500 publicados; 12 resultados |
| Serviço + categoria + Assis/SP + preço | 1.802 ms | 666 resultados elegíveis; 12 na página |
| Área de atendimento | 2.188 ms | 4.500 distintos; sem duplicação |
| Última página | 1.737 ms | 12 resultados; ordenação/paginação no banco |
| Busca vazia de resultados | 1.873 ms | Total zero verdadeiro |
| Página regional de Assis | 767 ms | Oferta real e indexação habilitada |
| Perfil com portfólio | 1.288 ms | Perfil e item real da fixture |

O sitemap percorreu **4.509 URLs em dez chamadas**, em aproximadamente **43,6 segundos** no processo local. Esse custo é um risco para timeout e consumo de banco a validar em staging; não foi convertido em garantia de capacidade ou latência de produção. O relatório guarda os índices encontrados. O ensaio não inclui latência externa, pooler, múltiplas conexões, I/O de produção ou p95 estatisticamente representativo.

### Navegador e Core Web Vitals

Evidências em [browser/report.json](audits/decpro2-04/browser/report.json) e [browser/metrics.json](audits/decpro2-04/browser/metrics.json): Next de produção, Chrome headless real, transporte Auth sintético e SQL local. Homepage, busca, região e perfil nas larguras **1440, 1024, 768, 430, 390 e 360 px**. Foram verificados metadata/social, thumbnails, páginas adicionais/vazias, sitemap/robots, teclado, contraste amostral e cache por requisição. O número final de capturas, erros e status HTTP está nesses artefatos, não em uma aprovação remota presumida.

Resultado final do navegador: **24 capturas, seis cenários, zero erros de console e nenhum overflow horizontal**. Nas 24 navegações, TTFB ficou entre **7–81 ms**, LCP observado entre **84–620 ms** e CLS observado foi **0**; o contraste amostral título/fundo foi **6,42:1**. Rota desconhecida retornou HTTP 404; perfil ausente retornou shell HTTP 200 para Googlebot/Twitterbot, com `noindex` e sem schema de empresa. Uma RPC atende metadata/conteúdo da página; a verificação das imagens ocorre em requisições separadas e não foi removida.

TTFB, LCP e CLS coletados são amostras de navegação local, sem throttle de rede/CPU, com 15 fornecedores públicos na fixture de browser, não 5 mil nessa camada. O ensaio SQL de 5 mil é separado. **INP e p75 de usuários reais não foram medidos.** A análise de acessibilidade não equivale a certificação ou auditoria completa com leitores de tela. Há verificações específicas de teclado e contraste amostral; menus completos e tecnologias assistivas continuam na matriz manual.

Metas de campo: LCP ≤2,5 s, CLS ≤0,1 e INP ≤200 ms no percentil 75, segmentados entre mobile/desktop, conforme [Web Vitals](https://web.dev/articles/vitals). Esses limiares não são resultados demonstrados pelo ensaio local.

Reprodução local, sem flag remota nos ensaios:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
node scripts/audit-launch-capacity.mjs
node scripts/audit-launch-migrations.mjs
node scripts/audit-launch-browser.mjs
```

O browser requer o Chrome instalado no caminho usado pelo script e uma build concluída. Os scripts de ensaio não são rotinas de migração/deploy; usam banco efêmero e dados identificados como QA.

## 5. Revisão das quatro migrations e procedimento manual

### Ordem, compatibilidade e risco

Pré-requisito: conferir no ambiente correto a cadeia anterior, incluindo **202610170001–202610170005**, e eventuais intervenções manuais. A presença dos arquivos no repositório não comprova a versão do banco remoto.

| Ordem | Migration | Efeito, permissões e risco |
| --- | --- | --- |
| 1 | `202610200001_decpro_public_discovery.sql` | Cria busca pública ampliada e mantém assinatura/OID/ACL da busca legada por wrapper. `anon` e `authenticated` executam a nova RPC, com publicação e DTO públicos canônicos, limites e quota. Sem DML, tabela ou RLS. Busca normalizada e ordenação global exigem medição; os índices existentes não cobrem toda substring normalizada. |
| 2 | `202610200002_decpro_public_services.sql` | Adiciona duas colunas JSONB com defaults vazios/checks; RPCs de proprietário autenticado, guarda da categoria, cópia privada da composição pública existente e mesma quota. A composição pública só recebe dados explicitamente públicos. Sem backfill de dados privados ou mudança de RLS. `ALTER TABLE` exige lock: planejar janela e timeout, mesmo com defaults constantes. |
| 3 | `202610200003_decpro_client_requests.sql` | Índice parcial por cliente/data/id e RPC de 12 solicitações do cliente atual. Só `authenticated`, exige `decpro_is_client`, não retorna rascunhos alheios e reutiliza lead/conversa/proposta/contrato. Não altera linhas nem RLS. O índice é criado dentro de transação, sem `CONCURRENTLY`; avaliar volume e impacto sobre escrita na janela. |
| 4 | `202610200004_decpro_contract_supplier_sync.sql` | Substitui uma função interna preservando assinatura/OID/ACL. Parceiro novo só é projetado com localização real, sem impedir contrato/financeiro. Não altera histórico/documento aceito ou dados durante aplicação. Fingerprint reconhece apenas as duas definições revisadas, normalizando CRLF/LF; divergência remota aborta e exige inspeção. Não retirar essa guarda. |

Ensaio em [migrations.json](audits/decpro2-04/migrations.json): dados de organizações/clientes/eventos da fixture preservados, políticas sem alteração e novos grants conferidos. A cópia privada do perfil e `decpro_refresh_contract` não ficaram executáveis por `anon`, `authenticated` ou `service_role`. A compatibilidade foi provada **com o baseline local**, não com alterações remotas desconhecidas.

### Antes de aplicar — operador autorizado

1. Confirmar projeto, host, ambiente e responsável; manter staging separado da produção. Identificar versão de banco, histórico e se alguma das quatro já foi aplicada parcialmente/inteiramente. Não repetir arquivos 001–003: usam `CREATE`/`ADD COLUMN` de aplicação única.
2. Obter backup recente verificável, exportar definições/ACL relevantes e confirmar teste de restauração. Guardar fora do Git com acesso restrito. Banco e objetos Storage precisam de estratégia conjunta; [backups do banco não incluem os binários do Storage](https://supabase.com/docs/guides/platform/backups).
3. Conferir as funções/colunas exigidas e comparar a função atual de contratos com o fingerprint da 004. Inventariar índices e políticas anteriores; guardar evidência sanitizada.
4. Escolher janela e limites de lock/statement apropriados ao tamanho real. Pausar apenas a escrita necessária pelo procedimento aprovado. Não mudar RLS ou deixar `service_role` no browser para facilitar a aplicação.
5. Executar **um arquivo integral por vez**, na ordem 001 → 002 → 003 → 004, primeiro em staging. Cada um contém `BEGIN/COMMIT`. Se houver erro, parar, confirmar rollback e não avançar para o próximo nem editar o arquivo histórico para forçar sucesso.
6. Registrar cada resultado no processo de histórico adotado pela operação. Execução avulsa no SQL Editor não deve ser confundida com registro automático no histórico de migrations da CLI.

### Conferência de resultado — exemplos somente de leitura

```sql
select to_regprocedure('public.decpro_public_discovery(text,text,text,text,integer,text)') as discovery,
       to_regprocedure('public.decpro_save_public_services(uuid,jsonb,jsonb,text)') as services,
       to_regprocedure('public.decpro_client_requests_page(integer)') as requests;

select column_name, data_type, column_default, is_nullable
from information_schema.columns
where table_schema='public' and table_name='provider_profiles'
  and column_name in ('public_offerings','public_service_details');

select indexname, indexdef from pg_indexes
where schemaname='public' and indexname='decpro_client_requests_page';

select n.nspname, p.proname, p.prosecdef, p.proconfig,
       has_function_privilege('anon',p.oid,'execute') as anon_execute,
       has_function_privilege('authenticated',p.oid,'execute') as authenticated_execute,
       has_function_privilege('service_role',p.oid,'execute') as service_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','decpro_private') and p.proname in
 ('decpro_public_discovery','decpro_provider_public_services','decpro_save_public_services',
  'decpro_client_requests_page','decpro_refresh_contract','profile_without_public_services');

select md5(replace(prosrc,E'\r\n',E'\n')) as contract_refresh_fingerprint
from pg_proc where oid='public.decpro_refresh_contract(uuid)'::regprocedure;
```

Depois: conferir limites/grants com a matriz do artefato, ausência de alterações inesperadas em políticas, schema cache do PostgREST, contagens/referências e defaults. Exercitar busca anônima, salvar serviços como proprietário, recusar outro usuário, solicitar orçamento, acompanhar pelo cliente e completar contrato de perfil sem localização. **SQL Editor como owner não comprova RLS**: testar com sessões reais de cada papel.

### Rollback: possibilidades e limites

- **Antes do commit:** rollback transacional desfaz DDL do arquivo atual; esse caminho foi testado localmente. Arquivos anteriores já confirmados não são revertidos junto.
- **Depois do commit:** não há script destrutivo automático de down. Preferir correção incremental e rollback da aplicação para release compatível com schema aditivo. Não apagar colunas JSON com dados já preenchidos, índices, contratos ou snapshots para voltar uma versão.
- A busca legada passa a depender da nova função após 001; simplesmente remover a função nova quebra o wrapper. Uma reversão exige restaurar a definição legada previamente exportada e revisar dependências/grants.
- Em 002, a composição original fica no schema privado; restaurá-la exige revisão explícita. Manter os novos dados até definir exportação/migração segura, mesmo se a aplicação anterior não os utilizar.
- Em 003, pode-se manter índice/RPC aditivos ao reverter a aplicação; não há motivo para apagar solicitações existentes.
- Em 004, restaurar a definição anterior reintroduz a falha de localização. Qualquer reversão deve usar a definição/ACL capturada do ambiente e avaliar contratos em andamento.
- Restore de backup pode perder gravações posteriores e exige conciliar pagamentos externos, convites revogados e bloqueios. Não executar restore sobre produção sem plano, escopo e autorização específicos.

## 6. Checklist de homologação e implantação

Cada linha exige responsável, data, evidência sanitizada e resultado. **Itens abaixo ainda não estão aprovados remotamente.** Dados de QA só em ambiente de teste isolado; perfis de produção só com dados e autorização legítimos.

### Contas reais de teste e integração

| Gate obrigatório | Roteiro / resultado esperado |
| --- | --- |
| Identidade | Criar cliente A/B, profissional A/B, organização A/B e admin pelas rotas Auth reais; confirmação de e-mail, recuperação, logout e sessão expirada. Preservar fornecedor/origem após autenticação. |
| Tenant/IDOR | Tentar IDs de outra organização em eventos, contratos, pagamentos, convidados, reservas, RPCs e paths Storage. Negar acesso e produzir **zero gravações** em B. |
| Admin | Senha/desafio/sessão/role ausentes, inválidos e expirados negam acesso; liberação sensível separada; cookies de outra sessão não servem. Aprovar/bloquear organização sem confirmar pagamento junto. |
| Descoberta regional | Consultar Assis/SP e áreas atendidas reais, combinar categoria/serviço/cidade/UF/sort/página; validar vazio, alias/canonical e retirada imediata de perfil despublicado/bloqueado. Sem perfis artificiais para liberar indexação. |
| Perfil/mídia | Serviços e preços opcionais, categoria alterada, portfólio/thumbnail/capa, contato só quando público, verificação autorizada e avaliações elegíveis reais. Validar cards sociais com crawler externo. |
| Cliente | Favorito/remoção/comparação, conversa de participantes em duas sessões, resposta e recebimento de proposta, estados e destino do contrato correto. |
| Comercial/financeiro | Lead → evento → proposta/revisão/aceite → contrato/documento/assinatura → parcelas → pagamento informado → confirmação → uma receita por pagamento. Repetir a mesma chave após simular falha de rede; não duplicar. |
| Alterações | Vencimento relativo após mudar data do evento, parcela paga protegida, contrato cancelado preservando histórico/recebido; nenhuma mutação da versão aceita. |
| Planejamento | Checklist, convidados/acompanhantes, grupo/mesa/capacidade e tarefa compartilhada sem acesso a notas privadas. |
| Acervo | Reserva simultânea conflitante com duas sessões, carga além da data, retorno parcial, avaria/manutenção e saldo reconciliado com movimentos. |
| Site/RSVP | Troca de template sem perda, preview privado, publicação explícita, slug duplicado/retry, galeria e programação seletiva; convite rotacionado/revogado, acompanhante acima do limite e tentativa de enumerar convidados recusados. |
| Assist | Desabilitado sem configuração; com provedor de teste autorizado: consentimento, dados mínimos, quotas, timeout/erro, prompt malicioso e ausência de ações financeiras/contratuais. |
| Notificações | Dois participantes reais, Realtime/polling, lidos/não lidos, preferências, logout e remoção de vínculo. Conferir jobs/cron e atrasos; UI não comprova entrega externa. |
| Moderação/privacidade | Verificação sensível, remoção de imagem pelo editor admin existente, denúncia/moderação de avaliação, auditoria de ações críticas, exportação e pedido de privacidade sem exposição cruzada. |
| Dispositivos | Chrome, Safari/WebKit e Firefox; Android/iOS reais; teclado, leitor de tela, zoom 200%, foco/menu/modal, upload e mensagens de erro. Verificar contraste além da amostra automatizada. |

### Variáveis e serviços externos a conferir — nomes, nunca valores

- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: projeto correto e chave pública; nenhuma chave privada em `NEXT_PUBLIC_*`.
- `DECPRO_ENV`, `DECPRO_SUPABASE_HOST`, `DECPRO_SITE_URL`, `NEXT_PUBLIC_SITE_URL` e ambiente da hospedagem: isolamento e origem HTTPS canônica iguais no build/runtime. Confirmar domínio, TLS, redirecionamento de alias e URLs de callback/recuperação permitidas no Auth.
- `ADMIN_SECURITY_QUESTION`, `ADMIN_SECURITY_ANSWER_HASH`, `ADMIN_CHALLENGE_SECRET`, `ADMIN_SENSITIVE_DATA_HASH` e `SUPABASE_SERVICE_ROLE_KEY`: somente servidor, responsáveis e rotação definidos, duas barreiras realmente funcionando. Não mudar o modelo de autenticação para contornar configuração.
- Auth/SMTP e links de e-mail, buckets/políticas Storage, objetos/miniaturas, limites de upload, Realtime e cron: checar disponibilidade e permissões no projeto efetivo.
- IA opcional: `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, orçamento, limites, políticas/retensão do fornecedor e consentimento; não ativar para satisfazer demonstração sem aprovação operacional.
- Geolocalização opcional: fornecedor e conectividade usados pelo endpoint existente, com falhas tratadas; a busca manual por cidade/UF deve continuar funcionando.
- Variáveis reservadas de push/WhatsApp não comprovam integração ativa. Conferir o transporte efetivamente implementado, sem anunciar automação inexistente.

### Jurídico, backup, monitoramento e incidentes

- [ ] Termos e Privacidade aprovados pelo responsável jurídico, substituindo a condição atual de **versão técnica para revisão**. Confirmar identidade da operação, contato de privacidade, retenção, fornecedores e condições comerciais. Não foi emitido parecer jurídico ou declaração de conformidade.
- [ ] Backup recente, retenção/acesso, proteção dos segredos e plano de Storage separados; restore ensaiado em projeto descartável, com tempo e perda potencial medidos. RPO/RTO aprovados pela operação, não presumidos pelo plano Supabase.
- [ ] Responsáveis e canal de plantão definidos; liveness `/api/health` e verificação privada de Auth/SQL/Storage/cron monitorados separadamente. O health público retorna `ok` do processo e não comprova saúde do banco.
- [ ] Alertas para 5xx, erros de Auth/RPC, duração/timeout, quota/custos, backlog e último sucesso dos jobs. Como metas iniciais propostas: 5xx >1% por cinco minutos ou três falhas consecutivas no smoke sintético devem acionar investigação. Não são alertas já configurados.
- [ ] Logs de infraestrutura redigem cookies, Authorization, respostas/contextos de IA, documentos, mensagens e tokens/URLs de convite. Reutilizar `operationalEvent` e `onRequestError`, sem despejar bodies/segredos para diagnóstico.
- [ ] Procedimento de incidente ensaiado: conter o fluxo afetado, preservar evidências sanitizadas, revogar credencial comprometida pelo fluxo autorizado, conferir consistência, corrigir/voltar release e comunicar pelo canal aprovado. Não apagar histórico ou liberar RLS para recuperar serviço.

### Deploy e rollback — procedimento preparado, não executado

1. Selecionar release/artefato aprovado e ambiente staging separado; confirmar instalação reproduzível pelo lockfile, Node/Next suportados e variáveis do ambiente. Executar lint/test/build e guardar os resultados da release final.
2. Fazer backup/ensaio de recuperação e aplicar manualmente as quatro migrations na ordem, com as verificações anteriores. Resolver qualquer divergência antes de seguir.
3. Publicar **somente em staging** pelo responsável autorizado e executar a matriz real, testes de concorrência/carga e inspeção de SEO/Storage. Não usar uma aprovação local como autorização de produção.
4. Após todos os gates assinados, aprovar janela, backup, observação e rollback de produção; conferir domínio/TLS/Auth, deploy e smoke de contas legítimas por papel, sem inserir fornecedores fictícios.
5. Abrir regionalmente com monitoramento e limites acordados. Manter artefato anterior compatível pronto. Regressão crítica exige voltar a aplicação ou desativar o recurso pelo controle existente autorizado; schema aditivo permanece até correção revisada.
6. Reconciliar contratos/recebimentos/movimentos e revalidar permissões após rollback. Restore de banco é procedimento diferente de rollback de deploy e precisa de aprovação específica.

## 7. Pendências e riscos priorizados

| Prioridade | Pendência / condição de encerramento |
| --- | --- |
| P0 — produção bloqueada | Quatro migrations remotas não aplicadas/verificadas; encerrar com histórico, fingerprints, ACL/RLS e smoke reais documentados. |
| P0 — produção bloqueada | Homologação real A/B, Auth/Storage/Realtime e recuperação ainda sem evidência; testar com contas de cada papel e zero vazamentos/gravações cruzadas. |
| P0 — produção bloqueada | Termos/Privacidade ainda técnicos, sem aprovação jurídica e identificação operacional final. |
| P0 — produção bloqueada | Backup/restore, responsáveis, monitoramento e rollback ainda precisam de confirmação no ambiente efetivo. |
| P1 — desempenho | Sitemap de 5 mil fornecedores custou 43,6 s localmente; perfis e verificações por imagem também têm custo. Medir em staging e respeitar orçamento de timeout; se necessário, desenhar particionamento/consulta ou índice incremental e repetir os testes. |
| P1 — supply chain | Cinco avisos altos de desenvolvimento; atualização compatível ou decisão de risco formal antes de usar a pipeline de release. Produção teve zero avisos nesta consulta, o que não certifica o sistema inteiro. |
| P1 — SEO | Soft 404 de recursos dinâmicos pode ter HTTP 200 com streaming, mantendo noindex. Inspecionar no Search Console do domínio e decidir se o negócio exige resposta HTTP estrita antes de mudar arquitetura/streaming. |
| P1 — integração legada | Contrato emitido sem evento mantém identidade imutável; não há vínculo retroativo automático. Evento deve ser vinculado antes da emissão no fluxo validado; mudança desse modelo requer desenho separado. |
| P2 — validação adicional | Leitores de tela, dispositivos reais, INP/p75, integrações opcionais e fallback da fonte ainda exigem conferência específica. Fontes independentes por site/domínio próprio não foram implementados nesta rodada. |

## 8. Funcionalidades ainda não testadas no ambiente real

Não foram executados signup/e-mail/recuperação reais no Supabase remoto, renovação/expiração real de JWT, desafios administrativos contra credenciais reais, upload/download com políticas remotas, concorrência com conexões nativas do projeto, entrega Realtime/notificações/cron, provedor externo de IA, GPS real, DNS/TLS/callbacks, backups/restores, deploy/rollback ou crawling de produção. Não há medição de tráfego real, INP ou CrUX/Search Console. Dados legítimos e consentimentos dos fornecedores de Assis ainda precisam ser conferidos pela operação.

Os testes automatizados cobrem a lógica local desses módulos, e os ensaios de browser usam código real com transporte isolado. Isso não transforma integrações externas não exercitadas em funcionalidades homologadas.

## 9. Critérios GO/NO-GO e situação atual

| Gate objetivo | Situação atual |
| --- | --- |
| Lint/test/build sem erro e nenhuma regressão crítica local | PASSOU localmente |
| Quatro migrations conferidas no banco de destino, sem divergência e com permissões corretas | PENDENTE — NO-GO de produção |
| Matriz A/B e papéis reais concluída, sem acesso cruzado; contratos/ledger/estoque conciliados | PENDENTE — NO-GO de produção |
| Backup + Storage + restore demonstrados, responsáveis e rollback aprovados | PENDENTE — NO-GO de produção |
| Termos/Privacidade aprovados | PENDENTE — NO-GO de produção |
| SEO remoto: origem/canonical, sitemap sem dados privados/vazios artificiais, robots e inspeção de URL | PENDENTE |
| Segurança de dependências de release | Produção sem avisos na consulta; cinco de desenvolvimento pendentes de tratamento/aceitação |
| Desempenho em infraestrutura real | PENDENTE; o ensaio local identificou risco, não comprovou capacidade |

Orçamento inicial **proposto para homologação**, a ser aceito pelo responsável: no banco de teste com 5 mil fornecedores e ao menos 200 amostras por caminho, 20 sessões concorrentes por 15 minutos, busca p95 ≤2 s, perfil p95 ≤1,5 s, erros inesperados <1%, nenhuma inconsistência/duplicação/violação de isolamento; sitemap completo dentro de 10 s e do timeout efetivo da hospedagem. Se falhar, corrigir ou redimensionar antes de anunciar suporte a esse volume. Não usar p95 estimado a partir das três amostras aquecidas locais.

O campo só terá aprovação de Core Web Vitals depois de volume suficiente e p75 por dispositivo dentro das metas da seção 4. Antes disso, usar ensaios representativos de rede/dispositivo para a decisão inicial, sem publicar uma certificação de CWV inexistente.

**Decisão final desta entrega: A) pronto para homologação controlada. B) não aprovado para lançamento. O lançamento segue bloqueado pelos P0; não foi declarado concluído.** Falha de isolamento, bypass administrativo, dado privado em rota pública, divergência de schema, backup não recuperável ou inconsistência financeira é NO-GO imediato, independentemente de métricas visuais.

## 10. Próximas ações em ordem de execução

1. Nomear responsáveis, projeto de staging e janela; aceitar os critérios de homologação e resolver o tratamento dos avisos de desenvolvimento.
2. Conferir cadeia remota anterior, backup/Storage e restauração; comparar definições/fingerprints sem expor valores de configuração.
3. Aplicar 200001 → 200002 → 200003 → 200004 em staging e registrar conferências/rollback ensaiado.
4. Configurar os serviços e contas reais de teste de cada papel, em ambiente separado; executar a matriz A/B e integração completa.
5. Medir 5 mil fornecedores, concorrência, imagens e sitemap no ambiente real; resolver o gargalo/timeout antes de aprovar esse volume.
6. Concluir jurídico, acessibilidade manual e inspeção SEO externa; confirmar dados/autorizações dos fornecedores regionais.
7. Revisar evidências e assinar GO/NO-GO. Somente com GO, autorizar migração/deploy de produção, smoke e observação regional; manter rollback disponível.

Artefatos de referência: [baseline](audits/decpro2-04/baseline.json), [preservação](audits/decpro2-04/preservation.json), [testes](audits/decpro2-04/tests.log), [build](audits/decpro2-04/build-exit.json), [lint](audits/decpro2-04/lint.log), [capacidade](audits/decpro2-04/capacity.json), [migrations](audits/decpro2-04/migrations.json), [scanner](audits/decpro2-04/security-scan.json), [audit completo](audits/decpro2-04/npm-audit.json) e [audit de produção](audits/decpro2-04/npm-audit-production.json).
