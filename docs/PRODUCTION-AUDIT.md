# Auditoria de produção — 7 de outubro de 2026

## Resultado e limites

Foram corrigidos gargalos verificáveis no código e validadas as migrations aditivas em PostgreSQL local (PGlite). Não houve alteração de dados ou esquema no Supabase remoto, carga remota, uso de service_role ou criação de usuários. O contrato remoto autenticado, a segunda verificação administrativa em navegador e operações reais ainda dependem de contas de teste: essa etapa não foi substituída pelos testes locais.

O projeto remoto respondeu às sondagens de leitura. As 15 tabelas operacionais negaram acesso anônimo com `42501`; o Auth informou cadastro por e-mail habilitado e confirmação automática. Isso verifica a fronteira anônima, não demonstra isolamento entre duas identidades remotas.

## Gargalos e correções

| Antes | Agora |
| --- | --- |
| Listagens liam todas as páginas de 1.000 registros e filtravam no React | Filtros, pesquisa, ordenação, contagem e range no PostgreSQL; 24 registros por coleção |
| Dashboard carregava todos os eventos, lançamentos e solicitações | Três COUNT sem payload e três próximos eventos; consultas paralelas |
| Financeiro somava toda a tabela no servidor Next | RPC de SUM, com NUMERIC PostgreSQL e RLS, opcionalmente por evento |
| Calendário carregava três tabelas completas | RPC com período, UNION e páginas de 30 compromissos |
| Cada cartão solicitava uma URL assinada | Uma assinatura em lote para a página; isolamento do prefixo mantido |
| Acervo carregava todas as reservas | Uma agregação para os IDs da página e a data consultada |
| Formulários carregavam todos os relacionamentos | 30 opções iniciais, IDs atuais em lote e pesquisa autenticada com debounce de 300 ms |
| Admin renderizava todas as empresas | Wrapper da RPC existente entrega páginas de 50; guarda administrativa e segunda verificação preservadas |
| Impressão poderia ser truncada pela paginação | Documento completo transmitido em lotes de 100 itens, no-store, conteúdo escapado e verificação de versão ao terminar |
| Upload só conferia MIME e assinatura inicial | Sharp decodifica, limita pixels, remove metadata e cria master WebP de até 1.600 px e thumbnail de 640 px |
| Atualização invalidava todos os módulos | Invalidação direcionada aos módulos dependentes; configurações continuam invalidando a identidade compartilhada |
| Limite administrativo vivia na memória do processo | Contador atômico PostgreSQL por usuário, sem RPC de reset acessível ao cliente |

Formulários impedem reenvio durante submit e possuem estado `aria-busy`, botão desabilitado e feedback de salvamento. Uploads e criação de solicitações possuem limites compartilhados de 60 e 120 tentativas por usuário em dez minutos. Auth mantém as proteções nativas do Supabase; configurações de CAPTCHA e limites do projeto precisam ser verificadas no Dashboard antes de lançamento.

## Imagens e integridade

O bucket continua privado e o banco armazena caminhos. Novos arquivos usam `organization_id/resource/uuid.optimized.webp` e `uuid.thumb.webp`; os cartões recebem thumbnails. MIME aceito: JPG, PNG e WebP; entrada máxima de 3 MB e 16 milhões de pixels. O servidor nunca confia na extensão fornecida. Upload parcial ou gravação recusada tenta remover ambas as variantes. Substituição/exclusão direta remove o par. Imagens antigas continuam compatíveis e podem precisar de conversão controlada posteriormente.

Storage continua com URLs de dez minutos, sem otimização compartilhada do Next que pudesse misturar dados privados. Fotografias de cartões são lazy. As transformações nativas do Storage dependem de configuração/plano; a implementação não depende delas. Referência: [documentação Supabase](https://supabase.com/docs/guides/storage/serving/image-transformations).

As constraints financeiras, FKs compostas de tenant, restrições de exclusão financeira, triggers de orçamento e advisory locks transacionais de reserva existentes foram mantidos. Os testes verificam rejeição de capacidade excedida; PGlite possui uma sessão e não comprova concorrência real entre conexões PostgreSQL independentes.

## Migrations e RLS

Aplicar antes de publicar este código, em ordem:

1. `202610070001_decpro_scale.sql`: índices para consultas reais, trigramas, resumos financeiros, disponibilidade e calendário.
2. `202610070002_decpro_admin_throttle.sql`: limite administrativo compartilhado e tabela privada de contadores.
3. `202610070003_decpro_rls_pagination.sql`: conjunto de organizações ativas por statement, índices de ordenação estável e FKs consultadas.
4. `202610070004_decpro_admin_page.sql`: paginação da resposta da RPC administrativa existente.
5. `202610070005_decpro_write_limits.sql`: limites de upload e solicitações.

Não foram alteradas migrations históricas. O workspace não possui configuração/vínculo CLI remoto, portanto nenhuma migration foi aplicada remotamente. Revisar contratos e índices já existentes no remoto antes da aplicação, com backup e janela de manutenção: CREATE INDEX dentro de transação pode bloquear escritas. Não resetar o banco. Para tabelas significativamente maiores, preparar separadamente CREATE INDEX CONCURRENTLY e evitar índices redundantes após EXPLAIN.

A policy operacional mantém as mesmas condições: usuário membro e organização active. A nova função fornece apenas os IDs ativos do próprio `auth.uid()`, permitindo avaliar o conjunto uma vez por statement. Funções de resumo são SECURITY INVOKER, continuam sujeitas a RLS e negam execução anônima. Os contadores têm RLS e nenhuma permissão de acesso direto. Referência: [recomendações oficiais de RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

O wrapper administrativo limita rede/DOM, mas a RPC interna existente ainda é materializada no PostgreSQL. O contrato remoto dessa RPC precisa ser confirmado com a conta administrativa; antes de volume muito maior, sua implementação deve receber paginação direta preservando aliases e autorização.

## Evidências

- `npm run lint`: aprovado.
- `npm run build`: aprovado; permanece aviso do Next sobre métricas de fallback de Google Sans Flex. A fonte principal carrega e foi preservada.
- `npm test`: 61 testes aprovados, incluindo regressões Auth/SSR, organizações, planos, admin, RLS, Storage, financeiro, estoque, paginação, impressão e imagens.
- Dataset PostgreSQL local: 50.000 clientes e 50.000 transações distribuídos entre duas organizações; paginação/busca/agregação em aproximadamente 111 ms na execução registrada; EXPLAIN da página: 0,737 ms e uso de `decpro_page_clients`. Estes resultados não representam latência de produção nem throughput concorrente.
- Admin local: paginação de 5.000 organizações, 50 linhas na resposta e recusa para usuário comum.
- Todos os 15 recursos operacionais foram sondados localmente contra outro tenant para leitura, update e delete. Os testes existentes também cobrem FKs cruzadas e Storage.
- Chrome 768/390 px: formulário de evento aberto, filtros e menu mobile, sem overflow horizontal com o CSS do build. Nove destinos disponíveis no menu. Conferência visual privada utiliza fixtures; não valida mutations remotas.
- Bundle analisado: 28 chunks JS, cerca de 259 KB gzip somados de todas as rotas, maior chunk cerca de 72 KB. A soma não é o download inicial de uma página. Sharp e credenciais ficam no servidor; páginas não foram transformadas integralmente em Client Components.
- `npm audit --omit=dev`: zero vulnerabilidades. Audit completo: cinco alertas high na cadeia de desenvolvimento eslint/fast-glob/micromatch/braces; a sugestão automática é downgrade incompatível do Next, não foi aplicada.

## Reprodução e próximos passos

`npm test` executa o dataset em memória e nunca insere fixtures no remoto. Para apenas volume: `node --test --test-name-pattern="100000" tests/database.test.mjs`. Para sondagem remota read-only: `node scripts/audit-remote.mjs`.

Credenciais de contas dedicadas podem ficar em `.env.audit.local`, ignorado pelo Git: `AUDIT_TEST_EMAIL`, `AUDIT_TEST_PASSWORD`, `AUDIT_ADMIN_EMAIL`, `AUDIT_ADMIN_PASSWORD` e `AUDIT_OTHER_ORGANIZATION_ID`. O script usa clientes separados, não reutiliza sessão administrativa, não modifica registros e não registra identificadores, e-mail, senha, tokens ou conteúdo pessoal. A segunda verificação administrativa deve ser conferida pelo fluxo normal da aplicação, nunca contornada.

Para carga concorrente futura, usar uma cópia isolada do banco com dados sintéticos, duas conexões reais disputando a última unidade do mesmo item e 10/25/50 usuários virtuais progressivos. Medir p50/p95/p99, taxa de erro, CPU, memória, conexões e planos de execução. Não dirigir carga ao projeto remoto sem autorização específica.

Riscos restantes: migrations pendentes; testes autenticados remotos pendentes; concorrência entre conexões não medida; limpeza de objetos órfãos quando registros filhos são removidos por cascade ou quando Storage falha; thumbnails ausentes em arquivos legados; exportações excepcionalmente grandes sujeitas ao timeout do host; offset e COUNT podem ficar caros em organizações muito grandes; RPC administrativa interna ainda materializa resultados. Esses pontos impedem afirmar que toda a capacidade de produção já foi certificada.

Após crescimento substancial, medir antes de mudar: keyset pagination, consultas de edição apenas sob demanda, índices demonstrados por EXPLAIN/pg_stat_statements, política de retenção/limpeza de assets, limites e métricas de egress, pool de conexões e limites de instância. Manter Next.js + Supabase; não há evidência atual que justifique microserviços ou outro banco.
