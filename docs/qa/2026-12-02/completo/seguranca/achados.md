# Segurança: autorização e isolamento (modo completo, 2026-12-02)

Agente: qa-seguranca. Alvo: servidor local `http://127.0.0.1:3001` e o projeto Supabase de teste. O agente não alterou código nem dados. As consultas ao banco usaram somente SELECT. Os logs abaixo não contêm chaves, senhas, hashes nem URLs do banco.

## Resumo

Nenhuma falha de isolamento foi encontrada. Todas as tentativas de acesso cruzado foram negadas no servidor e no banco, e as rotas privadas redirecionam sessões anônimas. Os achados são de severidade baixa: as páginas negadas respondem HTTP 200 com uma mensagem de erro de conexão ou de migration em vez de 404; o papel `member` tem o mesmo acesso que `owner`; e duas funções de gatilho com SECURITY DEFINER aceitam EXECUTE de `anon`.

| Verificação | Resultado |
|---|---|
| Rotas privadas sem login (86 caminhos) | Redirecionam (307 para `/entrar` ou `/daniel/olimbo@@/decpro22/entrar`) |
| cliente2 e cliente1 abrindo IDs um do outro | Negado |
| DJ: convidados, mesas e presentes de cliente2 (`share_planning` desligado) e de cliente1 | Negado |
| Cerimonialista e equipe: convidados de cliente1 (`share_planning` ligado) | Permitido (8 convidados) |
| Floricultura e DJ abrindo `/contratos`, `/eventos`, `/comercial`, `/conversas` da Couto Cerimonial | Negado |
| Cliente no painel admin | Redireciona para `entrar?error=forbidden` |
| RLS em tabelas `public` | Habilitada em todas; nenhuma política `true` fora de catálogos |
| SECURITY DEFINER sem `search_path` fixo | Nenhuma (342 funções em `public`) |
| Admin sem desafio (sessão nova via supabase-js) | RPCs administrativos negados (42501) |
| Storage | Todos os buckets privados; anon e cliente2 não baixam imagem de site privado |

## Achados

### Acesso negado aparece como erro de conexão ou de migration, com HTTP 200
- Severidade: baixa
- Perfil: cliente2, cliente1, fornecedor-dj, fornecedor-florist
- Rota: `/cliente/propostas/<id de outro cliente>`, `/cliente/conversas/<id>`, `/cliente/gastos/<id>`, `/cliente/planejamento/<id>`, `/cliente/sites/<id>`; `/profissional/planejamento/<id>?tab=guests`, `/profissional/contratos/<id>`, `/profissional/conversas/<id>`, `/conversas/<id>`, `/conversas/contratos/<id>`, `/comercial/leads/<id>`
- Viewport: 1280 px (padrão do agent-browser)
- Evidência: `c2-proposta-c1.png`, `c2-conversa-c1.png`, `c2-planejamento-c1.png`, `dj-convidados-c2.png`, `dj-convidados-c1.png`, `cer-convidados-c2.png`. Log:
  ```
  [seg-c2] /cliente/propostas/f1235029-… -> "Não foi possível carregar esta página Confira sua conexão e tente novamente."
  [seg-dj] /profissional/planejamento/104eeab8-…?tab=guests -> "Vamos tentar novamente Não foi possível carregar estes dados. Se for o primeiro acesso aos módulos, confira se a migration operacional foi aplicada."
  fetch(...) status: 200 (página negada) / 200 (página própria)
  ```
  Um UUID inexistente produz a mesma tela que o UUID de outro cliente, então a resposta não revela se o registro existe. Já `/eventos/<id>`, `/contratos/<id>` e `/comercial/propostas/<id>` mostram "Registro não encontrado", que é o comportamento correto.
- Causa provável: o RPC nega com 42501 e a exceção chega ao error boundary: `src/app/cliente/error.tsx:8` (texto de conexão) e `src/components/workspace/error.tsx:6` (texto sobre migration, exposto a usuários finais).
- Correção sugerida: nas páginas de detalhe, converter a negação de acesso ou a ausência do registro em `notFound()`, como já fazem `/eventos/[id]` e `/contratos/[id]`; retirar a menção a migration da mensagem do error boundary do workspace.

### Papel `member` tem o mesmo acesso que `owner`
- Severidade: baixa (depende de decisão de produto)
- Perfil: equipe-cerimonial (`member` da Couto Cerimonial)
- Rota: `/financeiro`, `/configuracoes`, `/perfil-publico`, `/contratos/<id>`, `/profissional/conversas/<id>`, `/comercial`
- Viewport: 1280 px
- Evidência: `eq-financeiro.png`, `eq-configuracoes.png`, `eq-contratos-4defb8d4-bace-4bc9-.png`, `eq-profissional-conversas-9e0411.png`. Pelo supabase-js, a mesma conta lê `client_contracts` (1), `conversations` (1), `messages` (4) e `quotes` (1) da empresa. O membro vê o financeiro, as configurações da empresa e o perfil público, e lê as conversas do dono com a cliente.
- Causa provável: `public.decpro_can_operate` não considera `organization_members.role`, e nenhuma página ou ação do workspace verifica o papel (não há `"owner"` em `src/`).
- Correção sugerida: confirmar com o dono se é intencional. Se não for, restringir financeiro, configurações e perfil público a `owner` no RPC e na ação correspondente, e documentar os papéis em `docs/architecture.md`.

### Funções de gatilho SECURITY DEFINER executáveis por `anon`
- Severidade: baixa (endurecimento)
- Perfil: anon
- Rota: RPC `handle_new_user`, `rls_auto_enable`
- Viewport: não se aplica
- Evidência: `select proname from pg_proc … where prosecdef and has_function_privilege('anon', oid, 'execute')` lista as duas, ao lado de 26 funções públicas intencionais (`decpro_public_*`, helpers de storage). Chamada anônima via supabase-js: `handle_new_user` retorna `PGRST202` e `rls_auto_enable` retorna `0A000 cannot display a value of type event_trigger`. Nenhuma das duas executa, então não há impacto conhecido.
- Causa provável: o privilégio padrão `EXECUTE TO PUBLIC` não foi revogado nessas duas funções.
- Correção sugerida: em uma migration nova, `revoke execute on function public.handle_new_user(), public.rls_auto_enable() from public, anon, authenticated;`.

## Detalhes por teste

### 1. Rotas protegidas sem login
Script `fetch` com `redirect: 'manual'` e sem cookie: 86 caminhos com IDs reais, cobrindo `/cliente/*`, `/profissional/*`, `/dashboard`, `/eventos/*`, `/comercial/*`, `/contratos/*`, `/financeiro`, `/conversas/*`, `/orcamentos/*`, `/acervo/*`, `/configuracoes`, `/onboarding`, `/planos` e `/daniel/olimbo@@/decpro22/*`. Todos responderam 307. Duas rotas responderam 200, ambas públicas: `/planejamento` (página de marketing) e `/auth/definir-senha` (formulário). `/admin` responde 404, conforme `src/proxy.ts`.

### 2. Isolamento entre personas
IDs reais obtidos via SELECT: evento de cliente1 `e37d4d15…`, evento de cliente2 `104eeab8…`, contrato de cliente1 com a Couto `4defb8d4…`, contrato de cliente2 com o DJ `0d3c7422…`, conversas `9e0411c4…` e `3cb381a2…`, propostas aceitas `f1235029…` e `a587d000…`, lead da Couto `31781276…`.

- Navegador (`seg-c2`, `seg-c1`): cada cliente abre os próprios recursos (controle positivo) e não abre os do outro.
- supabase-js com a chave publicável, cliente2 contra cliente1: `events`, `event_guests`, `event_tasks`, `client_contracts`, `conversations`, `messages`, `quotes`, `quote_versions`, `contract_installments` e `transactions` retornaram 0 linhas. `decpro_planning_summary` retornou `42501 Planning access denied`. O teste inverso, cliente1 contra cliente2, também retornou 0 linhas e 42501.
- Fornecedores (`seg-flor`, `seg-dj`) contra a Couto: `/contratos/<id>`, `/comercial/propostas/<id>`, `/orcamentos/<id>` e `/eventos/<id>` mostraram "Registro não encontrado"; os demais caminhos mostraram o error boundary (achado 1). Pelo supabase-js, `commercial_leads` e `organization_members` da Couto retornaram 0 linhas para o DJ, e os leads do DJ retornaram 0 linhas para a cerimonialista.

### 3. Planejamento compartilhado
- DJ e cliente2 (`share_planning` desligado): o DJ vê o evento em `/profissional/planejamento` com Checklist, Prazos, Cronograma e Tarefas. As abas Convidados e Mesas falham com negação. `decpro_event_gifts_manage` retorna `42501 Site manager required`. `event_guests` retorna 0 linhas. O resumo traz `"guests": null`.
- DJ e cliente1 (sem contrato): página negada; `decpro_planning_summary` retorna 42501.
- Cerimonialista e equipe com cliente1 (`share_planning` ligado): `event_guests` retorna 8 linhas, e as abas Convidados e Presentes carregam (`cer-convidados-c1.png`, `eq-convidados-c1.png`).
- Cerimonialista com cliente2: negado (42501).

### 4. RLS e funções
- `pg_class.relrowsecurity` está ligado em todas as tabelas `public`. As únicas políticas `using (true)` são `provider_categories.category_read` e `event_intake_options.intake_options_read`, ambas somente leitura de catálogo para `authenticated`.
- `anon` não tem grants em tabelas `public`.
- Das 342 funções SECURITY DEFINER em `public`, todas fixam `search_path`; só `rls_auto_enable` usa `pg_catalog` em vez de `''`.
- Admin: o `admin@qa.test` autenticado pelo supabase-js, sem o desafio administrativo, recebe `42501 Administrative access denied` em `decpro_admin_trust_page`, `decpro_admin_sensitive_records`, `decpro_admin_people` e `decpro_admin_metrics`. Cliente1 e a cerimonialista recebem o mesmo erro.

### 5. Painel admin e área sensível
- Cliente2 e cliente1 em `/daniel/olimbo@@/decpro22` e `/usuarios` são redirecionados para `entrar?error=forbidden` (`c2-admin.png`).
- Com `admin@qa.test` e a área sensível liberada, `/clientes`, `/privacidade` e `/verificacoes` carregam (`adm-clientes-liberado.png`).
- Depois de 5 minutos (23:05), a mesma sessão foi redirecionada para `/clientes/verificacao?next=…` em `/clientes`, `/privacidade`, `/verificacoes` e `/clientes/documento/<id>` (`adm-clientes-expirado.png`). A área sensível exige a segunda verificação.
- Fora da área sensível, `/usuarios` e `/empresas` continuam acessíveis (`adm-usuarios-expirado.png`). Nenhum CPF ou CNPJ aparece completo: `/empresas` mostra 72 valores mascarados. E-mails de contato aparecem (24 a 25 por página), comportamento que parece intencional.

## Não coberto
- `node scripts/audit-security.mjs`: não executado. O script grava `docs/SECURITY-SCAN.json`, fora de `docs/qa/`, o que viola a regra de escrita deste agente.
- Ações de servidor (server actions) com IDs de outra empresa. O teste exigiria POST que altera dados e foi evitado.
- Viewports 320/768/1440: este agente testou autorização, não layout.
- Sites de evento e presentes de clientes QA: o seed não cria site para cliente1 nem para cliente2, então só foram testados a negação e o storage do site privado existente.
