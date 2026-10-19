# Correção da 202610160002

A migration completa é [202610160003_decpro_discovery_support_hotfix.sql](../supabase/migrations/202610160003_decpro_discovery_support_hotfix.sql). Aplicação **manual, depois da 202610160002**. Esta entrega não executa SQL remoto, não faz commit/push/deploy e não modifica as quatro migrations anteriores. A alteração é transacional: uma falha reverte a aplicação inteira.

## Recuperação das RPCs e policies

A 160002 tinha colocado wrappers em 202 assinaturas de RPCs autenticadas e `support_enabled_account` em todas as tabelas públicas com RLS. Isso também alterava funções SQL para PL/pgSQL e impunha a segunda senha a páginas administrativas comuns.

A 160003 restaura uma vez as definições de `decpro_private.enabled_original_*`, no mesmo OID público, preservando assinatura, parâmetros/defaults, retorno, ACL e volatilidade. As oito funções com snapshot `sensitive_original_*` recuperam também a definição anterior à barreira sensível. Os snapshots privados permanecem, sem grants para browser/service role. Não existe hook para reescrever RPCs futuras.

O inventário das 202 assinaturas está em [restored-rpcs.json](audits/discovery-support-hotfix/restored-rpcs.json). O teste compara OID, nomes/tipos de parâmetros, defaults, retorno, volatilidade e ACL antes/depois. Para as funções administrativas anteriormente embrulhadas, a volatilidade recuperada é a do snapshot anterior à barreira sensível.

Somente policies chamadas `support_enabled_account` no schema `public` são removidas. O teste compara a definição integral de **todas as outras policies** antes/depois, incluindo permissividade, comando, roles, USING e WITH CHECK.

## Allowlist da proteção de conta encerrada

| Ponto explícito | Escopo |
| --- | --- |
| `decpro_can_operate`, `decpro_active_organizations`, `decpro_member_of` | Negam o usuário encerrado e filtram organizações encerradas. Preservam a autorização original e os filtros de tenant. |
| `decpro_is_client`, `decpro_manage_provider`, `decpro_has_admin_challenge` | Negam identidades encerradas antes dos checks originais. Chats/contratos/planejamento continuam usando esses mesmos vínculos. Admin não ganha acesso às conversas. |
| `decpro_limit_write` | Mantém a quota original e todos os triggers existentes; nega escrita de conta encerrada antes de consumir quota ou alterar dados, inclusive em SECURITY DEFINER. Fluxos anônimos continuam com sua autorização original. |
| `decpro_registration_access` (duas assinaturas), `decpro_initialize_workspace_provider`, `decpro_privacy_export`, `decpro_notification_preferences`, `decpro_notifications_page`, `decpro_message_inbox_state`, `decpro_set_message_sound`, `decpro_save_notification_preferences`, `decpro_save_identity`, `decpro_register_client_account`, `decpro_take_assist_turn`, `decpro_take_operation_attempt`, `decpro_update_settings`, `create_organization`, `select_subscription_plan` | Lista literal de RPCs ligadas diretamente à identidade; guard antes de chamar o original preservado. Não percorre grants para escolher RPCs futuras. |
| `support_identity_enabled` | Apenas `profiles`, `organization_members`, `decpro_accounts`, `client_profiles`, `platform_admins`, `notification_preferences`, `notification_receipts`, `privacy_requests`, `provider_review_reports`, `provider_reviews`, cujas policies próprias incluem `auth.uid()`. Nenhuma policy permissiva é substituída. |
| `decpro_visible_provider` | Mantém elegibilidade/publicação canônica; exclui organização encerrada e proprietário encerrado de perfil independente. A publicação não depende do JWT de quem está vendo. |

Encerrar um usuário preserva workspaces com outro membro habilitado. O teste cobre outro membro ativo e outro membro já encerrado: o segundo não impede o bloqueio de um workspace cujo único membro válido era o encerrado. Usuários inexistentes ou com `banned_until` futuro também não contam como membros válidos. Workspaces são bloqueados em ordem estável durante a decisão. Um perfil pertencente à organização compartilhada é preservado; perfis independentes do usuário são desativados. Histórico financeiro, contratos, mensagens e Auth users não são apagados.

## Admin comum e segunda autorização

| RPC/área | Autorização após correção |
| --- | --- |
| `decpro_admin_companies`, `decpro_admin_company_detail`, `decpro_admin_people`, `decpro_admin_marketplace`, `decpro_admin_manual_registrations`, `decpro_admin_organizations_page` | Challenge administrativo principal original. Documentos mascarados e `office_address` omitido dos DTOs comuns. |
| `decpro_provider_owner_options` | **Administrativa**: busca nomes/e-mails de Auth users para atribuição no editor de profissionais do admin. Original restaurado integralmente, com `decpro_assert_platform_admin()`. A opção `owner` de `ProviderPicker` só é montada no editor administrativo de perfil independente. |
| `decpro_provider_partner_options` | Outro endpoint, usado para parceiros do profissional, com ownership original. Não exige challenge administrativo do profissional. |
| `decpro_admin_trust_page('reviews')` e `decpro_admin_moderation_audit` | Challenge principal; auditoria limitada a ação, ator, ID e data de moderação. Não retorna documentos, notas privadas de verificação ou snapshots de identidade. |
| `decpro_admin_trust_page('verification')`, decisão e leitura administrativa de anexos de verificação | Segunda autorização: esses registros contêm identidade/documento/nota privada. Proprietário continua podendo acessar seus próprios anexos. |
| Área Clientes de suporte, revelação de documento e encerramento | Segunda autorização de cinco minutos, vinculada à sessão. |
| Privacidade administrativa | Segunda autorização: solicitações podem conter notas e dados pessoais. Não há uma RPC `decpro_admin_privacy_requests` no banco do projeto; a tela consulta a tabela protegida. |

O Next deixa de exigir a segunda senha na lista genérica de consultas administrativas e no editor administrativo de profissionais. A revisão documental continua exigindo-a também na Server Action; a autorização final é novamente verificada pelo banco.

O challenge adicional mantém `bcryptjs.compare` no servidor, `ADMIN_SENSITIVE_DATA_HASH` privado, challenge principal válido, rate limiter compartilhado, comparação antes da emissão e nova checagem de usuário/sessão. Somente o servidor chama `decpro_issue_sensitive_challenge`, que exige service role e concede cinco minutos. Senha digitada/hash não entram no banco, logs ou relatório. Testes executam comparação bcrypt real e cenários incorreto, limitado, desautorizado, não configurado e correto.

## Storage e sessões

Quatro policies restritivas novas em `storage.objects` cobrem SELECT/INSERT/UPDATE/DELETE para authenticated. Conta ativa ainda precisa passar pelas policies de ownership/bucket existentes. Conta encerrada não insere, altera ou remove arquivos, nem lê arquivo privado, mesmo apresentando o JWT antigo.

A leitura permite o subconjunto realmente público: bucket marcado public, avatar/capa/portfólio de profissional elegível com consentimento de descoberta pública, e imagens vinculadas a site de evento publicado com privacidade pública. Não se abre bucket privado inteiro. Testes cobrem imagem pública de profissional compartilhado e capa pública de evento; trocar o site para privado remove a exceção. As policies restritivas anteriores continuam aplicadas.

**Não foi implementado logout administrativo por UUID.** A versão instalada de `@supabase/auth-js` expõe `auth.admin.signOut(jwt, scope)`, que exige o JWT do usuário-alvo; não oferece `signOutById`. O admin tem o próprio token, não o token do usuário encerrado. Usar o token do administrador desconectaria a pessoa errada. Não se fabrica token, não se lê refresh token e não se remove `auth.users`/`auth.sessions`. Referências: [implementação oficial do SDK](https://github.com/supabase/auth-js/blob/master/src/GoTrueAdminApi.ts), [sessões Supabase](https://supabase.com/docs/guides/auth/sessions), [signout](https://supabase.com/docs/guides/auth/signout).

Portanto, a sessão Auth pode ainda existir/renovar, mas o banco nega a operação protegida em toda nova requisição; `getIdentity` também recusa a conta antes de renderizar o painel. A validação envia a mesma identidade antiga após encerramento e verifica o bloqueio. URLs assinadas já emitidas são bearer URLs com validade própria: o hotfix não promete revogá-las antes do TTL; as novas leituras autenticadas de arquivos privados são bloqueadas por RLS. Não há service role no browser.

## CPF do usuário

Não há CPF em `profiles`/`client_profiles`. A fonte legítima é `clients.document_number`, apenas quando `clients.linked_user_id` aponta para o UUID de Auth. A função privada aceita CPF de 11 dígitos com verificadores válidos e rejeita sequência repetida. Um CPF válido distinto no conjunto retorna o valor; ausência ou CPFs válidos conflitantes retorna `null`. Nenhum vínculo por e-mail ou documento da organização é utilizado.

`decpro_admin_sensitive_records('users')` acrescenta somente o CPF mascarado. `decpro_admin_reveal_user_document(uuid)` exige a segunda autorização e registra usuário-alvo/resultado na auditoria, sem gravar CPF no log. A página de revelação é Server Component; passa apenas UUID/tipo na URL, nunca o documento completo. Documentos de organizações continuam no endpoint específico existente.

## Recursos preservados e validação

Registry `company_names`, preflight, unicidade transacional, busca pública, tombstones, grants sensíveis/auditoria, inbox, badge, som, polling/Realtime e publicação canônica permanecem. Os testes confirmam equivalência de `Daniel Fotografias`, `daniel fotografias`, `DANIEL   FOTOGRAFIAS` e distinção de `Daniel Fotografias Assis`. Draft sem apresentação/categoria é aceito; empresa vazia/NULL continua proibida pela estrutura original, sem inventar nome.

Testes PostgreSQL locais aplicam todas as migrations em PGlite, com roles/JWT/RLS reais de fixture. Incluem recuperação de metadados/ACL, preservação das policies, edição/upload/publicação, opções do profissional e do admin, eventos do cliente, busca anônima, CPF, acesso sensível, Storage, JWT antigo, workspace compartilhado, isolamento de conversas e preservação financeira. Upload executa Server Action/otimização reais com transporte Storage local; não envia arquivos ao Supabase remoto.

O navegador usa Next de produção + Chrome em três perfis isolados, com todo transporte Supabase interceptado para PostgreSQL local. [Relatório](audits/discovery-support-hotfix/report.json): 11 verificações, sem erros de console/hydration, incluindo admin comum, barreira sensível, edição/publicação e refresh do perfil profissional, planejamento do cliente, mensagens/badge/som e encerramento via modal com JWT antigo. Realtime foi mantido offline intencionalmente para testar polling; esse ensaio não comprova entrega Realtime remota. Login usa identidades Auth simuladas; não foram usadas credenciais reais nem testado o provedor remoto de senhas.

Resultado final: `npm test` **547/547**, lint sem erros/avisos de ESLint e build concluído com código **0**. O build mantém um aviso já existente do Next: ausência de métricas de fallback para Google Sans Flex. Depois da última inclusão na allowlist, os sete testes específicos do hotfix foram novamente aprovados. `git diff --check` passou. [Resumo verificável](audits/discovery-support-hotfix/validation.json) e [git status](audits/discovery-support-hotfix/git-status.txt).

O working tree já continha alterações do trabalho anterior. Elas foram preservadas; a 160002 ainda aparece untracked localmente apesar de já estar aplicada no remoto, conforme informado pelo usuário. Não há commit/push. Os hashes das migrations 150001, 150002, 160001 e 160002 permaneceram idênticos aos registrados no início deste trabalho.

202610160003 NÃO foi aplicada no Supabase remoto.
