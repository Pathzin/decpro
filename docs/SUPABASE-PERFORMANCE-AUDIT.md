# Performance — 13/10/2026

## Medido

O teste `account-provider-partnerships.test.mjs` aplica toda a sequência SQL em PostgreSQL local PGlite, cadastra 500 profissionais adicionais, mede o ranking real via RPC sob authenticated e registra `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` de recebidas. Resultado bruto, ambiente, contagem e tempos estão em `docs/audits/account-provider/performance.json`. Esse motor em memória serializa statements; não representa hardware/plano do Supabase, RTT externo, conexões concorrentes nem limites de infraestrutura.

A suíte existente também conserva o ensaio com 100.000 registros de operações, pesquisa/página/agregação e plano SQL. Não foi introduzido teste destrutivo ou carga no remoto. Browser QA usa componentes React reais e CSS de produção com dados sintéticos; mede layout, interações e hidratação, sem usar credenciais de clientes.

## Achados comprovados na arquitetura

| Área | Antes | Depois / avaliação |
|---|---|---|
| Cadastro público | `getClaims` no proxy precedia entrega de formulário estático | Zero consulta Auth no proxy para abrir cadastro; autorização de retomada e ações preservada |
| Auth | Helpers/layouts repetiam `getUser` e account type | React cache por render/request, com mesmos parâmetros e cliente. Nenhum cache global por usuário e nenhum `getSession` usado para autorizar |
| Workspace | Membership → empresa → perfil, serial | Membership/perfil independentes em paralelo, empresa após ID. Workspace deduplicado; leitura fresca após mutação de empresa |
| Provider | Nome independente só em metadata/e-mail | Uma leitura restrita de profile, reutilizada no request; perfil gerenciado também deduplicado |
| Categorias | Catálogo repetido por componentes | Cache apenas no request; consultas em lotes de 200 para superar row cap sem lista truncada |
| Catálogo profissional | Funcionalidade inexistente | Uma RPC de ranking + uma consulta de categorias em paralelo; uma chamada de assinatura para todas as imagens da página |
| Parceiros | Lista unilateral limitada a 100 e consulta de IDs seguida de profiles | JOIN paginado no SQL, 12 resultados, DTO estreito e reputação somente para a página |
| Perfil cliente | Trust/reviews aguardados antes de áreas/portfólio/categoria/favorito | Contato, trust, reviews, apresentação, áreas, portfólio, categoria e favorito executam em grupos paralelos; nenhuma consulta por card |
| Storage | Pipeline WebP/thumb existente; assinaturas em batch | Preservado; batch deduplica caminhos, thumbnails de 600 s. Documentos privados continuam com TTL curto. Nada em cache público de dados privados |
| Realtime | Canal por conversa + polling de 15 s visível | Preservado cleanup do canal/timer; troca global de identidade remove todos os canais antes de reload. Navegar/parcerias não abrem Realtime |

Não foi encontrado N+1 de **requests de rede por card** no catálogo. Há computação correlacionada SQL em `decpro_provider_trust_internal` para cada candidato do ranking: avaliações, comprovação, eventos e tempo de resposta. O teste local confirmou custo desnecessário antes da paginação. A migration nova usa `decpro_provider_rank_trust` somente com nota/contagem/reputação/verificação para ranking e filtros; calcula o DTO completo de respostas/eventos/documentos para no máximo 12 providers após paginação. Um comparativo com o mesmo conjunto/filtros/ordem verifica igualdade exata dos resultados. As medições locais não comprovam latência remota. Antes de materializar confiança, medir planos/latência e projetar invalidação de reviews/moderação/verificação/contratos; preservar autorização. Não trocar verificação por estado de client.

## Índices e consultas

Novos índices são direcionados às novas consultas: par não ordenado ativo (unicidade/concorrência), inbox `(partner_id,status,updated_at,id)`, outbox `(provider_id,status,updated_at,id)` e portfolio `(provider_id,position,id)`. Reutilizados os índices já existentes de providers/categoria/região, service areas/provider, reviews/provider/status, verification/provider/date, conversations e messages/conversation/cursor. Não foram duplicados índices existentes nem criado índice em toda coluna.

Em tabelas pequenas o planner pode escolher Sequential Scan corretamente; conferir o plano bruto e cardinalidade, não forçar índice para “melhorar” o teste. Em staging usar dados representativos e `EXPLAIN (ANALYZE, BUFFERS)` com queries SELECT seguras, sob o papel apropriado, observando estimativa/linhas reais, loops, sort/spill, buffers e custo dos helpers RLS.

Queries candidatas a medir: ranking + confiança; dashboard de operações/comercial; planos de mensagens antigas; resumo financeiro/parcelas; listagem de eventos; leitura de perfil completo. DTOs/listas novas são paginados. O `SELECT *` de helpers internos que usam um rowtype não é propagado ao navegador; DTOs e SELECTs externos omitem tokens, Auth records e contatos sem consentimento.

## RPCs e consolidação

Preservados wrappers de compatibilidade `decpro_rank_providers`, `decpro_discover_trusted_providers` e motor catalogado: uma implementação de ranking. Candidatos a consolidar futuramente, sem apagar agora: APIs de discovery antiga/catalogada, múltiplos summaries de dashboard, chamadas de perfil/contato/apresentação/trust e múltiplas listagens de contrato para públicos diferentes. Consolidar exige manter as diferenças de autorização e snapshots; não usar RPC genérica que retorna tabelas privadas.

A nova apresentação tem DTO específico para público autenticado e edição autorizada; contato comercial privado não recebeu GRANT SELECT genérico. RLS/helpers continuam ativos, e policies de leitura profissional usam helper SECURITY DEFINER restrito para evitar recursão na própria provider_profiles. As novas policies utilizam subquery escalar para o check constante `decpro_is_professional` (initPlan); verificações de visibilidade por provider permanecem por linha.

## Inferido, não uma medição de produção

Remover Auth anterior ao cadastro elimina aquela dependência de rede. React cache reduz chamadas repetidas durante um render, não entre usuários nem indefinidamente. Paralelizar leituras independentes diminui waterfall quando há RTT real. Batch de assinatura evita uma solicitação por foto. Paginação limita retorno/HTML. Índices de inbox/outbox sustentam os filtros novos. Todos são ganhos arquiteturais; tempos de p50/p95/p99 devem ser coletados no ambiente real.

## Não verificável sem Dashboard/staging remoto

Não foram medidos CPU, memória, tamanho/IO de disco, saturação do pool, conexões máximas/ativas, plano contratado, Storage total, egress, requests, MAU ou concorrência Realtime. Não existe base para afirmar “aguenta X usuários” nem atribuir a demora a insuficiência do Supabase.

Monitorar em staging/produção:

- CPU, memória, conexões/pool e espera por conexão.
- Tamanho do banco, índices, bloat, IO/buffers e slow queries.
- Query latency p50/p95/p99, frequência e planos de `pg_stat_statements` quando disponível.
- Storage, tamanho de objetos/thumbs, egress/bandwidth e frequência de signed URLs.
- Requests/erro por Auth, PostgREST/RPC e Storage; tempo de `getUser` e cadastro.
- Auth MAU; Realtime connections, canais por sessão, eventos e reconexões.
- Error rate, timeouts e duração end-to-end das navegações no navegador/Next.

Comparar esses números com os limites **atuais** do plano escolhido no Dashboard; esta auditoria não presume valores comerciais. A arquitetura pode reduzir desperdício e manter segurança, enquanto capacidade final depende de infraestrutura, cardinalidade, índices, frequência de uso e carga medida. Upgrade de plano deve ser uma decisão baseada nessas métricas.

## Resultado final reproduzível

Amostra local de 500 profissionais adicionais, página de 12: mediana de três execuções alternadas após aquecer ambos os caminhos, referência com trust completo para todos os candidatos **728.7 ms**, otimizado **305.1 ms**. Os três pares brutos e EXPLAIN estão em [performance.json](audits/account-provider/performance.json). A execução compartilhou CPU com a suíte local; não é benchmark de plano/Supabase remoto. O teste verifica igualdade exata do DTO, ordenação, motivos e filtros entre os caminhos. Não existe garantia de redução proporcional em produção.

Validação: 434/434 testes; lint sem erros ou avisos; build de produção aprovado. O build mantém o aviso do Next para falta de métricas de fallback da fonte Google Sans Flex. Chrome: 90 combinações de tela/largura e 32 verificações de interação/sessão, sem overflow ou erro de hidratação. Regressão PortalShell: 74 verificações em 19 rotas, zero hydration warnings, com controle negativo reproduzindo o problema antigo.

Reproduzir: npm run lint; npm test; npm run build; iniciar servidor local de QA em 3110; node scripts/audit-account-provider.mjs; node scripts/audit-portal-hydration.mjs. Adapters são isolados e não executam cadastros ou uploads remotos.

## Bloco H — frontend e performance percebida

A auditoria global posterior, com medições antes/depois no App Router real, layouts persistentes, redução de prefetch, streaming, revisão de sessão/Storage e preview SQL de dois profissionais, está em [GLOBAL-PERFORMANCE-AUDIT.md](GLOBAL-PERFORMANCE-AUDIT.md). A nova migration 202610130002 é de aplicação manual; nenhum SQL foi aplicado remotamente. Os números deste documento para o bloco anterior permanecem sua referência histórica.
