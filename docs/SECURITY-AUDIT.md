# Auditoria defensiva — Fases 6 + 7

> Referências ao Assist neste relatório são históricas. O módulo foi removido do produto; consulte o [escopo atual](../PRODUCT.md) e o [setup](setup.md).

Escopo local, não destrutivo, em 11/10/2026. Código, migrations completas em PostgreSQL isolado, catálogo de funções/policies, build, navegador local, lockfile e busca de segredos. Sem pentest de produção, cadastro remoto, reset, upload real, alteração de dados reais ou execução de migrations remotas. As definições de alguns RPCs comerciais anteriores à primeira migration local são modelos de fixture: comparar obrigatoriamente essas funções com o projeto real em staging.

## Auth e administração

`requireIdentity` valida identidade no servidor. A autorização de organização passa por status ativo, membership e RPCs tenant-scoped. Metadata editável no navegador não confere privilégio administrativo. As barreiras administrativas existentes permanecem: sessão Auth válida, `platform_admins.is_admin=true`, desafio adicional bcrypt com cookie HMAC vinculado a usuário/sessão/versão e grant privado de banco. O grant expira em até 600 segundos. O cookie é HttpOnly, Secure em produção e SameSite=Lax; as ações privilegiadas verificam novamente a condição administrativa.

`/admin` e derivados continuam retornando 404, sem redirecionar ou indicar a rota real. O endereço administrativo foi retirado do robots público; URLs internas não substituem autenticação. Auditoria HTTP cobre acesso anônimo às novas rotas Assist/privacidade e páginas administrativas. Testes existentes cobrem desafio, expiração, versão, tentativas e revogação. Login/logout/cookies de sessões reais entre dispositivos ainda exigem staging.

## RPCs e multitenancy

O catálogo [rpc-catalog.json](audits/phase-6-7/rpc-catalog.json) lista individualmente assinatura, DEFINER/INVOKER, search_path, EXECUTE por papel, delegações e risco de privilégio. Um grep de `auth.uid()` não é prova de autorização: os testes verificam relações e negações por famílias abaixo. Funções puras/booleanas também aparecem; triggers, manutenção e helpers internos não devem ganhar EXECUTE por conveniência.

| Família | Barreira revisada | Risco residual / validação |
| --- | --- | --- |
| Intake/eventos/acervo/financeiro | decpro_can_operate, FK composta e guard de tenant | Comparar RPCs legados do projeto; volume/limites em staging |
| Comercial/propostas | Tenant ou destinatária explícita, versão e snapshot | IDOR/aceite/revisão cobertos localmente |
| Contratos/recibos | Membro/gerente, locks e saldo confirmado | Pagamentos reais são externos; confirmar receipt manualmente |
| Disponibilidade | Relação, provider lock e capacidade após escrita | Concorrência validada com PostgreSQL nativo |
| Reviews/verificação | Contrato elegível; admin com desafio para decisões | Documentos privados; jurídico/abuso humano continua necessário |
| Planejamento/convidados | Evento derivado; visibilidade; provider relacionado | Não expor raw task notes nem convidados a fornecedores |
| Operação/logística | Tenant/evento e transições com idempotency key | Acervo físico requer conferência humana |
| Sites/RSVP/público | DTO mínimo, publicação, token hash/expiry e limits | Proteção contra ataques distribuídos depende também da borda |
| Crescimento/recomendações | Perfil visível e ranking existente | Métricas com volume ainda precisam de staging |
| Notificações | Próprio destinatário e relação vigente com fonte | Preferências não autorizam acesso a dados alheios |
| Assist | Identidade de banco, whitelist literal, leitura e projeção | Sem ferramentas de escrita; modelo real ainda não testado |
| Privacidade | Titular próprio; admin com desafio; export 50/página | Export amplo e exclusão exigem revisão humana |
| Jobs/retenção | SQL owner; sem EXECUTE de browser/anon/service_role | Agendamento e monitoring dependem de configuração manual |

As tabelas public/decpro_private do catálogo local mantêm RLS. Novas tabelas não concedem DML diretamente a authenticated. Os testes negam organizações A/B, cliente sem vínculo, profissional sem relação, IDs forjados, papéis anon/service_role e acesso após remoção do vínculo. Aplicar as migrations novas não autoriza ampliar schemas expostos em PostgREST/GraphQL. A service key existente permanece restrita ao mecanismo administrativo server-only; não foi introduzida no Assist.

## Achados e correções

| Achado | Tratamento |
| --- | --- |
| Helper de quota já estava bloqueado no REST, mas não validava explicitamente `p_kind` | Defesa adicional na migration 005: reafirma REVOKE e aceita apenas read_site/invite/rsvp/read_profile/read_region, token até 210 caracteres; não foi confirmada exploração externa desse helper |
| Booleano interno de relação de planejamento exposto como RPC autônoma | Migration 005 revoga EXECUTE dos papéis de API; chamadas internas autorizadas continuam |
| Endereço administrativo anunciado no robots | Removido do arquivo público; mantém noindex e barreiras reais |
| Ambiente preview poderia ser rotulado development/production por variável | Boot valida VERCEL_ENV contra DECPRO_ENV, host esperado e origem HTTPS |
| URL inválida de alias poderia produzir erro com o valor da configuração | Boot emite somente nome da variável, sem valor |
| Agregação de tarefas repetia autorização para cada registro | Migration 004 autoriza evento uma vez para equipe/cliente, mantendo filtro de visibilidade e autorização individual de profissionais |
| Paginação da exportação dependia da quantidade de solicitações | Formulário GET com seção/página independente, teto de 50 registros |
| Advisory de braces na cadeia de dev | Pendente: não existe versão corrigida publicada na verificação; não foi aplicado downgrade de Next/ESLint |

## Storage, público, RSVP e Realtime

Pipeline de imagem existente aceita JPG/PNG/WebP até 3 MiB, decodifica no servidor e confere formato/páginas/dimensões, reencoda WebP e thumbnail. Buckets privados e policies de path/tenant/relação impedem leitura/escrita transversal. Documentos de verificação não são enviados ao Assist nem recebem acesso público. Contratos/tarefas/convites usam relações atuais, não apenas prefixos de path. Storage e URLs assinadas devem ser revalidados com usuários reais e após revogação em staging; uma URL já assinada tem validade própria até expirar.

Sites privados não entram no índice público. RSVP exige token de 64 hex, SHA-256 no banco, prazo de 180 dias e possibilidade de revogação; responde somente ao convite daquele token e não lista convidados. Restrições de acompanhantes, texto e capacidade permanecem. Não registrar tokens de convite em logs, analytics, Referer ou tickets de suporte. Verificar redaction de query strings na infraestrutura antes da publicação.

O chat usa assinatura filtrada por conversa e RLS de messages; payload Realtime serve para pedir uma leitura autorizada, não para aceitar dados arbitrários diretamente. Logout/troca de identidade removem canais. Não há tabela ampla de dados do Assist em publicação Realtime. Falta verificar sessões/JWT expirados, revogação de vínculo e renovação do websocket no serviço Supabase real; SQL local não prova comportamento de websocket.

## CSP, CSRF, XSS, PWA e segredos

CSP com nonce por request, frame-ancestors none, sem unsafe-eval em build de produção; nosniff, Referrer-Policy, Permissions-Policy e HSTS existentes. Teste HTTP envia nonce/CSP forjados e POST de Server Action cross-origin. A resposta do Assist é texto React, sem renderização de HTML arbitrário. Não acrescentado dangerouslySetInnerHTML para IA. Routes privadas e export têm no-store. Export exige identidade e produz JSON download; health é apenas `{status:ok}`, sem env, banco ou credenciais.

Service worker só cacheia assets públicos versionados e fallback estático. Não cacheia HTML autenticado, API, mutações, imagens assinadas nem query strings; offline não oferece dados privados. Revalidar upgrade do worker e logout em dispositivos reais.

`scripts/audit-security.mjs` verifica arquivos locais, índice Git, literal credencial, variáveis públicas e `.next/static` (incluindo sourcemaps), sem imprimir valores. `.env.example` contém somente nomes com valores vazios. Varredura local não certifica ausência de segredos em todo histórico Git, logs remotos, backups, source maps externos ou bundles de outros deploys. Não executado `--remote` nesta fase.

## Dependências e produção

Audit completo: 5 classificações altas na cadeia de desenvolvimento, uma causa em braces; audit `--omit=dev`: zero vulnerabilidades reportadas em runtime. Os números são do registry na data, não garantia permanente. O advisory [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) não tinha release corrigida; versão publicada consultada 3.0.3. Os globs de lint/build devem ser controlados pelo repositório, sem entrada pública, e CI isolada. Reexecutar audit antes do deploy; não usar `npm audit fix --force` que sugere alterar major de Next.

**Não certificar produção ainda.** Revisar schema real, Auth/Storage/Realtime, backups, jurídico, borda/WAF/rate limit de login e endpoints públicos, alertas operacionais e dev advisory. Claims locais, navegador com fixture e contagens de testes são evidência de implementação, não aprovação remota.
