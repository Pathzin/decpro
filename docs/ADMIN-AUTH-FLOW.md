# Autenticação administrativa: três barreiras

Revisão local em 19/10/2026. Sem commit, push, deploy, criação/alteração de
migrations, mudanças de RLS, credenciais reais ou Supabase remoto. Os testes
carregam o schema existente somente em PostgreSQL descartável local.

## Causa comprovada

`src/app/sitedoamor/entrar/page.tsx` consultava `getIdentity()` e
`findPlatformAdmin()`. A condição `user && !error && data` aceitava uma sessão
Supabase persistida de um administrador como motivo para redirecionar, sem
submissão de credenciais. Com ambos os challenges administrativos válidos,
redirecionava ao painel; sem eles, diretamente a `/sitedoamor/verificacao`.
O redirect estava no Server Component de login, não no proxy.

Antes: sessão antiga de administrador → pergunta (ou painel).
Agora: acesso explícito a `/sitedoamor/entrar` → formulário de e-mail e senha,
inclusive quando já existe sessão. GET não chama signOut, não apaga cookies e
não altera a sessão compartilhada de cliente/profissional.

## Barreiras e autorização

1. **Login:** e-mail/senha reais no `signInWithPassword`; consulta de
   `platform_admins.is_admin=true` com o token recém-retornado; `getClaims` verifica
   esse token e vincula a confirmação ao usuário e à sessão retornados pelo Auth.
2. **Pergunta:** exige identidade verificada, administrador ativo e comprovante
   assinado desse login. Valida `ADMIN_SECURITY_ANSWER_HASH` com bcrypt, mantém o
   limitador distribuído e revalida identidade/sessão antes de emitir o challenge
   administrativo no servidor e no banco. O comprovante de login é consumido.
3. **Sensível:** exige toda a autorização administrativa anterior; valida
   `ADMIN_SENSITIVE_DATA_HASH` e emite o sensitive challenge existente no banco.
   A tela permanece separada em `/sitedoamor/clientes/verificacao`, com título
   “Acesso protegido” e campo “Senha de acesso”. Não repete a pergunta.

`ADMIN_SECURITY_QUESTION` contém a pergunta. `ADMIN_CHALLENGE_SECRET` protege
assinaturas no servidor; não é uma quarta senha digitada pelo administrador.
Nenhum segredo real foi alterado ou registrado.

Mensagens distintas: “Usuário ou senha incorretos.”, “Resposta incorreta.” e
“Senha de acesso incorreta.” Configuração ausente continua com erro próprio.

O painel normal continua exigindo identidade, is_admin, cookie administrativo
válido e `decpro_has_admin_challenge()`. Não exige hash/challenge sensível.
Uma visita direta à pergunta sem login confirmado volta ao login; quem já tem
autorização administrativa válida no browser e no banco pode seguir ao painel.

## Classificação sensível preservada

- `/sitedoamor/clientes`: abas Colaboradores e Usuários, consultas para suporte
  e encerramento de contas (`SensitiveRecords` e `closeAdminAccount`).
- `/sitedoamor/clientes/documento/[id]`: revelação auditada de CPF/CNPJ.
- `/sitedoamor/privacidade`: leitura das solicitações de privacidade.
- `/sitedoamor/verificacoes`: documentação, notas privadas, auditoria de
  verificação e decisão de verificação (`decideVerification`).
- A leitura `decpro_admin_trust_page` continua sensível quando `p_kind` não é
  `reviews`. Moderação de avaliações continua com autorização administrativa base.

Não foram adicionadas áreas à classificação. Empresas, Usuários administrativos
ordinários, Marketplace, Configurações e demais páginas normais mantêm seus guards.
O fluxo preserva o destino e os filtros de páginas sensíveis. A validação do
retorno é repetida na página e na ação: somente rotas sensíveis existentes são
permitidas; URLs externas, outros caminhos e parâmetros desconhecidos são
descartados. O destino padrão é Clientes. Nenhuma rota nova foi necessária.

## Cookies, tempos e logout

| Elemento | Comportamento |
| --- | --- |
| `decpro-admin-login` (novo) | Comprovante da barreira 1, assinado com domínio `admin-login:`, vinculado a usuário/sessão; sozinho não autoriza nenhum dado administrativo. Consumido após a pergunta correta. |
| `decpro-admin-challenge` | Nome, assinatura existente, binding e prazo preservados. |
| Opções dos dois cookies | HttpOnly, SameSite=Lax, Secure em produção, path `/`. |
| Validade do comprovante | Reutiliza `CHALLENGE_TTL=600` segundos; não cria um prazo independente. |
| Challenge administrativo | 10 minutos, browser e banco; sem mudança de TTL. |
| Challenge sensível | 5 minutos no banco, sem cookie adicional e sem mudança de TTL. |

O logout apaga os dois cookies, chama `decpro_revoke_admin_challenge` e encerra a
sessão Supabase conforme o fluxo já existente. O sensitive challenge exige a
presença do grant administrativo da mesma sessão: sua revogação o torna inválido,
mesmo que a linha sensível ainda tenha prazo restante. Um novo login usa nova
sessão Auth. Teste com PostgreSQL local confirma a negação de ambas as permissões
após a revogação. Não foi preciso alterar o banco.

## Arquivos desta tarefa

Aplicação:

- `src/app/auth/actions.ts`
- `src/app/sitedoamor/actions.ts`
- `src/app/sitedoamor/entrar/page.tsx`
- `src/app/sitedoamor/verificacao/page.tsx`
- `src/app/sitedoamor/sensitive-actions.ts`
- `src/app/sitedoamor/(panel)/clientes/verificacao/page.tsx`
- `src/app/sitedoamor/(panel)/clientes/documento/[id]/page.tsx`
- `src/app/sitedoamor/(panel)/privacidade/page.tsx`
- `src/app/trust-actions.ts`
- `src/components/admin/sensitive-records.tsx`
- `src/components/admin/trust-console.tsx`
- `src/lib/admin.ts`
- `src/lib/admin-challenge.ts`
- `src/lib/admin-sensitive.ts`
- `src/lib/admin-sensitive-destination.ts` (novo)
- `src/lib/admin-data.ts`

Validação:

- `scripts/trust-preview.mjs`
- `scripts/audit-admin-auth-flow.mjs` (novo)
- `tests/auth.test.mjs`
- `tests/security.test.mjs`
- `tests/admin-auth-flow.test.mjs` (novo)
- `tests/discovery-support-hotfix.test.mjs`
- `tests/discovery-support-messages.test.mjs`
- Este relatório e `docs/audits/admin-auth-flow/{report.json,login-old-session.png}`.

## Testes e limites

14 cenários passaram em testes de ações/guards/renderização **e** em Chrome
headless usando o build de produção, os formulários reais e PostgreSQL local com
as funções/RLS do projeto. Auth foi simulado por transporte isolado; nenhuma conta
real foi acessada e nenhum pedido Supabase chegou à rede remota. Isso valida o
fluxo da aplicação e as autorizações locais; não é uma execução no Supabase real.

| Caso | Resultado observado |
| --- | --- |
| 1 | Deslogado: login mostra e-mail/senha, sem pergunta. |
| 2 | Deslogado na pergunta: volta ao login. |
| 3 | Credencial inválida: permanece no login, sem grant. |
| 4 | Não administrador: negado, sem grant. |
| 5 | Login administrativo válido: abre pergunta. |
| 6 | Resposta errada: permanece na pergunta. |
| 7 | Resposta correta: passa por `/sitedoamor` e abre Empresas. |
| 8 | Configurações normais: abre sem senha sensível. |
| 9 | Clientes protegido: abre a tela específica. |
| 10 | Senha sensível errada: permanece bloqueado. |
| 11 | Senha sensível correta: abre o destino original com os filtros. |
| 12 | Grant sensível expirado: pede senha novamente. |
| 13 | Logout com grant sensível vigente: revoga base e nega novo acesso. |
| 14 | Sessão Supabase antiga: mantém formulário; GET não desloga; não permite pular para a pergunta. |

Testes adicionais cobrem adulteração/expiração/troca de usuário ou sessão do
comprovante; intercâmbio indevido de cookies; open redirect; configurações
ausentes; limitador; falha do emissor; banco negado e autorização normal sem
configuração sensível.

- `npm run lint`: passou.
- `npm test`: **689 passaram, 0 falhas**.
- `npm run build`: passou, TypeScript incluído. Aviso já existente de fallback da
  fonte Google Sans Flex; não impediu o build.
- `git diff --check`: passou.
- Console do Chrome: **0 erros**; requisições falhas: **0**.

As primeiras execuções de QA identificaram mocks antigos e expansão de `$` nos
hashes fictícios do processo de auditoria. Foram corrigidos nos testes e no
ambiente do processo filho, sem tocar em `.env.local` nem nos hashes reais.

O workspace já continha muitas mudanças de tarefas anteriores. Foram preservadas,
inclusive migrations pendentes. Nada foi staged, commitado, enviado ou publicado.
`git status` final: 108 arquivos rastreados modificados, 1 exclusão preexistente,
518 arquivos não rastreados e 0 staged. A relação integral está em
`docs/audits/admin-auth-flow/git-status.txt`; esses totais incluem todo o trabalho
anterior, não apenas esta correção.
