# Desenvolvimento, staging e produção

> Lançamento regional DecPro 2.0 (21/10/2026): use a ordem de migrations e os gates atuais em [DECPRO2-04-LAUNCH-READINESS.md](DECPRO2-04-LAUNCH-READINESS.md). As sequências de migrations descritas abaixo são históricas; não reaplique arquivos antigos nem execute a sequência de 20261012 como roteiro da release atual.

Preparação local em 11/10/2026. **Nenhum deploy, domínio, cron remoto ou migration remota foi executado.** O estado final é NOT READY enquanto os gates abaixo não forem confirmados.

## Ambientes e variáveis

Desenvolvimento: `.env.local` fora do Git e banco local/fictício ou ambiente explicitamente autorizado. Staging: projeto Supabase separado, dados fictícios e URL HTTPS de preview. Produção: Supabase, origins, secrets e domínio próprios. Não copiar credenciais de produção para previews; `NEXT_PUBLIC_*` são embutidas no build e exigem novo build ao mudar.

| Variável | Uso / escopo |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | URL do backend do ambiente |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Apenas publishable/anon; nunca service key |
| DECPRO_ENV | development / staging / production; deve corresponder a VERCEL_ENV |
| DECPRO_SUPABASE_HOST | Host exato esperado do projeto; obrigatório staging/produção |
| DECPRO_SITE_URL | Origem HTTPS canônica; obrigatório staging/produção |
| NEXT_PUBLIC_SITE_URL | Alias opcional da mesma origem, sem credenciais/query/path |
| ADMIN_SECURITY_QUESTION | Desafio administrativo; servidor |
| ADMIN_SECURITY_ANSWER_HASH | Hash bcrypt; servidor; não usar resposta em claro |
| ADMIN_CHALLENGE_SECRET | HMAC, mínimo 32 bytes; servidor |
| SUPABASE_SERVICE_ROLE_KEY | Servidor administrativo existente; nunca cliente ou Assist |
| AI_PROVIDER / AI_MODEL / AI_API_KEY | Opcionais, servidor; configurar juntos; openai é o adaptador disponível |
| VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT | Reservados; preencher não ativa transporte push |
| WHATSAPP_PROVIDER | Reservado; nenhum envio automático nesta entrega |

Novas nesta fase: DECPRO_ENV, DECPRO_SUPABASE_HOST e as três AI_*. `.env.example` contém valores vazios. `instrumentation.ts` verifica ambiente no boot, rejeita segredos com prefixo público, origens indevidas, backend diferente do host esperado, configuração administrativa incompleta em staging/produção e adapter/modelo inválido. Não imprime valores.

Preparar secrets no painel protegido do ambiente; não enviá-los em chat nem guardá-los em docs. Em caso de rotação de desafio, invalidar grants/sessões conforme fluxo existente. Não estabelecer ADMIN_SECRET público ou fallback para pular o desafio.

## Validação local reproduzível

Node 24, Next 16.3.8 e lockfile atual foram usados. Consulte os guides locais de `node_modules/next/dist/docs/` antes de mudar APIs.

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd test
npm.cmd run build
node scripts/audit-rpc-catalog.mjs
node scripts/audit-scale-final.mjs
node scripts/audit-security.mjs
npm.cmd audit --omit=dev
```

Para HTTP/Chrome, iniciar `npm.cmd run start -- --hostname 127.0.0.1 --port 3109` e, em outro terminal, definir `$env:AUDIT_ORIGIN='http://127.0.0.1:3109'`; executar `node scripts/audit-security-http.mjs` e `node scripts/audit-final-ui.mjs`. As fixtures visuais não criam usuários ou dados remotos. Para concorrência nativa, `node scripts/audit-availability-concurrency.mjs --bin <diretorio-pg-bin>` cria cluster temporário de fixture; nunca fornecer diretório de dados de um banco real. Fechar somente o servidor/processos iniciados para essa validação.

Audit completo de dependências também é obrigatório; o dev advisory atual precisa de correção publicada ou decisão formal de risco para pipeline isolada. Não executar audit fix --force ou atualizar majors sem validação. Artefatos desta entrega estão em audits/phase-6-7.

## Staging: gate obrigatório

Não foi fornecido/autorizado um Supabase de staging separado nesta sessão. Portanto não foram criadas contas Auth A/B nem executados testes autenticados reais de browser/Storage/Realtime. O teste PostgreSQL local emula claims e certas funções pré-existentes; não substitui esse gate.

Antes do roteiro: confirmar o host esperado, backup, schema remoto, roles expostos, policies e versões das migrations; comparar especialmente RPCs de criação de organização/assinatura e admin anteriores ao primeiro arquivo local. Aplicar **somente as cinco migrations 202610120001–005**, em ordem, depois da 202610110005. Não repetir as anteriores, resetar banco ou alterar suas versões.

Criar dados fictícios e contas por fluxos Auth reais em staging, com aprovação do responsável: decoradora A, decoradora B, profissional A/B, cliente A/B e admin. Usar credenciais fora do Git e sessões separadas, sem compartilhar cookies. Executar:

| Perfil / área | Fluxo ponta a ponta e resultado esperado |
| --- | --- |
| Decoradora | Cadastro/login/liberação, cliente/evento intake, serviços, CRM/follow-up, proposta/revisão/envio, contrato aceito, entrada/parcelas, recibo confirmado e ledger |
| Profissional | Cadastro/perfil, visibilidade, data/capacidade/bloqueio, conversa, contrato e confirmação, tarefa compartilhada, realização/review e verificação |
| Cliente | Cadastro/login, busca com orçamento/data, favorito/comparação, conversa, aceite/rejeição/revisão de proposta, contrato, pagamento informado, planejamento/convidados e avaliação elegível |
| Operação | Reserva conflitante, separação parcial, load, scanner, etapas, devolução, incidente/manutenção/descarte, conferência e histórico |
| Site/RSVP | Rascunho/publicação/privado/público, imagens, convite individual, acompanhantes, resposta/repetição, expirado/revogado, impossibilidade de listar terceiros |
| Assist | Sem keys: estado amigável. Com fornecedor de teste autorizado: consentimento, todos os assuntos por papel, contexto mínimo, limites, timeout/erro, ranking preservado e pergunta com instrução maliciosa |
| Privacidade | Pedido próprio, export seção/página, bloqueio de IDOR e notas internas, desafio admin para resposta, não excluir automaticamente, revogação efetiva |
| A/B e adversarial | Forjar org/event/quote/contract/task/guest/scan IDs, RPC params e path Storage; negar acesso e não produzir efeito em B |
| Admin | /admin 404; sem sessão/role/desafio bloqueia; senha/desafio inválido, quota, expiração, revogação, cookie de outro usuário/sessão e metadados forjados |
| Realtime | Duas conversas A/B, delivery correta, canal adivinhado negado, logout/troca/JWT expirado/vínculo removido; nenhum novo dado privado entregue |
| PWA | Desktop/Android/iOS, instalação, offline estático, logout sem dados privados cacheados, upgrade do worker |
| Browsers / responsividade | Chrome, Firefox, Safari/WebKit quando disponíveis; 1440,1280,1024,768,390,360; teclado, focus, erros, formulários, upload e menus |
| Jobs/recuperação | Cron SQL owner, duas instâncias concorrentes, cursor/backlog, timeout/rollback, alertas e restore de banco + Storage em projeto de ensaio |

Guardar evidência sanitizada e resultado por caso, sem secrets/token do convite. Verificar inexistência de registros cruzados, valores de contrato versus snapshot, parcelas versus confirmado e estoque versus movimentos. Só após esse roteiro alterar o status do gate.

## Vercel e domínio

Escolher projeto/root corretos, framework Next.js, Node **24.x**, instalação `npm ci`, build `npm run build`, lockfile presente e `.env.local` excluído. Configurar variáveis distintas para Development, Preview e Production; preview deve apontar exclusivamente ao staging. Revisar região próxima do backend e duração disponível para a sequência Assist (quota + contexto + IA pode chegar a cerca de 33 s). Não abrir provider sem orçamento/limite de cobrança.

Vercel suporta a versão Node escolhida e separa os ambientes; confirmar esses settings no projeto efetivo antes da publicação. [Node na Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [ambientes](https://vercel.com/docs/deployments/environments).

Domínio é uma etapa manual: confirmar propriedade e projeto, aplicar somente registros DNS instruídos pelo painel, aguardar validação/TLS, estabelecer origem canônica em DECPRO_SITE_URL e gerar novo build. Configurar Supabase Auth Site URL e allowlist de redirects para staging/produção; não usar wildcard amplo de produção. Testar login, logout, recuperação, email, convites e CSP após DNS. Não alterar nameservers/MX ou outros registros sem escopo explícito. Domínio/TLS/Auth não foram configurados nesta entrega.

Não incluir CRON_SECRET em URL nem criar endpoint HTTP de manutenção. Agendamento é SQL owner-only pelo Supabase Cron, separado do deploy Vercel: seguir PRODUCTION-RUNBOOK e ops/enable_planning_cron.sql após aprovação.

## Push, WhatsApp e liberação

Inbox interna funciona com os registros existentes. Transporte push e WhatsApp permanecem deliberadamente inativos; ter VAPID/WHATSAPP_PROVIDER no painel não cria adapter ou envio. Futuro envio requer serviço, consentimento/opt-out, contrato, templates, autenticação, retry/idempotência, quota e teste separados. Nenhum pagamento é processado pelo DecPro.

Para liberar: concluir migrations/staging, backups e restore, texto jurídico e contato do controlador, domínio/Auth/TLS, rate limiting/borda, monitoring/cron/backlog, revisão de dependências e credentials. Assist é opcional e deve ficar desabilitado até validar o fornecedor. Só então preparar release e solicitar autorização específica do deploy; não publicar automaticamente por causa desta documentação.

A varredura local não encontrou um commit HEAD neste workspace. Antes da release, revisar e versionar o código/lockfile e guardar os checksums das migrations; não incluir env, exports pessoais ou dumps. Esta entrega não criou commit, tag ou push. `audits/phase-6-7/migration-checksums.json` permite conferir os cinco arquivos preparados para aplicação manual.
