# Descoberta pública, suporte protegido e mensagens

Aplicar manualmente **202610160002_decpro_discovery_support_messages.sql**, após
202610160001. A migration completa está em `supabase/migrations/`. As três
migrations anteriores aplicadas foram preservadas. Nenhuma operação remota,
commit, push ou deploy faz parte desta entrega.

## Antes de aplicar

Execute opcionalmente `docs/company-name-preflight.sql` (somente leitura). A nova
migration também audita os mesmos conflitos antes de criar os registros únicos
e **aborta toda a transação**, com os nomes normalizados e IDs conflitantes, se
houver duplicatas. Não renomeia nem apaga empresas. Não foi consultado o banco
remoto; a existência de conflitos reais precisa ser verificada nesse preflight.

O registro privado `company_names` tem PK na chave normalizada. Organização e
seu próprio provider compartilham uma identidade, permitindo o mesmo nome nas
duas representações. Empresas diferentes não podem reivindicar a mesma chave.
Normalização: Unicode NFKC, NBSP, espaços, caixa e acentos pelo normalizador já
existente, sem extensão `unaccent`. Nomes apenas semelhantes continuam aceitos.
O índice único arbitra concorrência; o feedback assíncrono do campo é apenas uma
antecipação. Erros de concorrência têm a mensagem amigável no banco e nas actions.
Nomes vinculados a contas encerradas permanecem reservados, preservando identidade
histórica. Nomes pessoais não são únicos.

## Configuração privada

- `ADMIN_SENSITIVE_DATA_HASH`: hash bcrypt de uma senha **adicional**, diferente
  da verificação administrativa inicial. Gerar por um gerenciador/processo seguro;
  não colocar senha em código, histórico do terminal, logs ou variáveis públicas.
- `SUPABASE_SERVICE_ROLE_KEY`: apenas no servidor, para emitir o grant após bcrypt.
  O browser/JWT não pode chamar o emissor. Nenhum Auth user é apagado.
- `GEOAPIFY_API_KEY`: opcional e apenas no servidor. A rota POST `/api/location`
  faz reverse geocoding por cidade no endpoint HTTPS fixo da
  [Geoapify](https://apidocs.geoapify.com/docs/geocoding/reverse-geocoding/).
  Não há fetch externo pelo browser nem coordenadas em URL pública.

Sem a configuração sensível, a consulta de dados pessoais permanece bloqueada.
Sem a chave Geoapify, permanece o seletor manual. Foram adicionados nomes vazios
ao `.env.example`; `.env.local` não foi alterado.

## Navegação e descoberta

Categoria sem região: somente o clique solicita geolocalização com precisão alta
desabilitada e timeout. Coordenadas são arredondadas para duas casas decimais,
usadas transitoriamente no servidor, sem persistência/logs, e descartadas.
Somente cidade/UF brasileira validada no catálogo existente volta ao browser.
Negação, navegador sem suporte, erro, timeout ou serviço sem configuração levam
à busca manual existente. Cidade já informada é respeitada sem pedir GPS.

`/buscar` pesquisa nome profissional e empresa via RPC paginada de 12 resultados,
com filtros cumulativos de categoria/cidade/UF/regiões atendidas. Usa
`decpro_visible_provider`, `public_discovery` e `decpro_public_provider_dto`, como
as páginas públicas regionais. Não oferece um catálogo paralelo nem retorna
drafts, bloqueados ou informações privadas. A pesquisa por nome não injeta demos.
O salvamento do perfil também revalida `/buscar`. Consultas são por requisição.

O hero reúne busca, categorias, imagem, benefícios e os dois CTAs existentes;
o segundo CTA grande foi retirado da composição da página. Logo, identidade e
conteúdo útil foram mantidos. A distribuição se adapta a desktop/tablet/mobile.

## Área sensível e exclusão

`/sitedoamor/clientes` exige o challenge administrativo existente **e** um grant
adicional de cinco minutos. Bcrypt é comparado somente no servidor, com limitação
de tentativas já existente. O grant fica em schema privado, ligado ao usuário,
à sessão Auth real e à versão da credencial. Expiração, logout, revogação do
challenge base e retirada da função administrativa invalidam o acesso.

As abas Colaboradores e Usuários são Server Components. Colaboradores exibem
empresa, profissional, categoria, documento mascarado, e-mail, telefone, região,
cadastro, status, modo de acesso, publicação, plano e IDs administrativos.
Usuários exibem identidade, e-mail, telefone existente, cadastro, status e
contagens de vínculos/eventos/contratos. Não foi inventado CPF para usuários:
o cadastro atual de `client_profiles` não tem esse campo.

CPF/CNPJ aparece mascarado inicialmente; visualizar completo exige navegação
explícita para uma página server-side protegida e auditada (sem prefetch).
Dados brutos de Auth não são retornados: **senhas, hashes, tokens e segredos nunca
são exibidos**. Apenas a versão derivada já usada pelo challenge fica no schema
privado; não é enviada ao usuário. Modais recebem a apresentação mínima necessária
à confirmação; nenhum objeto bruto de cadastro é passado ao Client Component.

Consultas administrativas antigas de cadastros também exigem o segundo grant e
mascaram documentos, impedindo contorno pelas URLs/RPCs antigas. RLS adicional
protege leituras diretas dos registros de privacidade/verificação/moderação.
O acesso próprio legítimo de clientes e profissionais permanece autorizado.

Excluir conta exige os dois challenges, motivo e texto `EXCLUIR`; não admite o
próprio admin ou contas/workspaces administrativos. Usa tombstone privado e
desativa permanentemente acesso/publicação. A organização de um usuário com
somente esse membro também é encerrada; empresas com outros membros continuam
disponíveis aos demais. Não apaga Auth, contratos, pagamentos, mensagens,
assinaturas ou auditoria. Reativar uma organização encerrada é recusado pelo
banco. Políticas restritivas e guards das RPCs autenticadas negam JWTs antigos,
e a leitura server-side da identidade verifica a conta ativa.

Não foi alterado o compartilhamento de sessão entre abas: permanecem os cookies
e o cliente Supabase existentes. Não há isolamento de contas por aba.

## Mensagens e som

Mensagens e Notificações são itens separados no menu profissional. Mensagens
usa conversas, participantes e recibos de leitura existentes, com última mensagem,
data, não lidas, destaque e badge. Administrador global não ganha leitura do chat.
O resumo da caixa inclui somente contagem, revisão e IDs/datas de eventos
autorizados; não inclui conteúdo privado no chrome do painel.

O browser usa o cliente Realtime existente. A migration adiciona as tabelas à
publicação `supabase_realtime` se ela existir e faltar alguma delas; não cria
serviços externos. Polling visível de 15 segundos e foco cobrem indisponibilidade
do Realtime. Mudança de revisão/contador atualiza a lista e badge.

“Som de mensagens” é opt-in (padrão desligado), persistido em
`notification_preferences`. Web Audio é desbloqueado somente por interação,
toca um tom curto em nova mensagem/proposta autorizada e respeita a preferência.
O primeiro carregamento estabelece baseline, IDs são deduplicados e refresh
não reproduz histórico. Não há solicitação de permissão de notificações.

## Validação

Testes SQL usam PostgreSQL local/PGlite e as migrations reais. Cobrem publicação,
normalização, nomes semelhantes, claims concorrentes, grants, expiração, dados
mascarados, exclusão com retenção, acesso com JWT antigo, RLS de chat, badge,
preferência e deduplicação. PGlite serializa as requisições de concorrência: o
teste valida um único vencedor/índice único; não simula duas conexões remotas.

Os testes de geolocalização simulam GPS e a resposta de reverse geocoding; nenhum
GPS real ou serviço pago foi usado. O roteiro de navegador em
`scripts/audit-discovery-support-messages.mjs` executa Next de produção + Chrome
isolado + PostgreSQL local, interceptando todo HTTP Supabase. O transporte
Realtime fica offline propositalmente para testar o fallback; não é validação
da configuração Realtime remota. Evidências ficam em
`docs/audits/discovery-support-messages/`.

Resultado final: **540 testes passaram**, `npm run lint` sem erros/avisos e
`npm run build` concluído. O build mantém o aviso preexistente do Google Sans Flex
sem fallback para ajuste de métricas; a compilação e TypeScript passaram.
O relatório do Chrome tem **9 verificações, 3 perfis isolados e zero erros de
console/rede**. Inclui som com interação real, persistência da preferência/F5,
exclusão pelo modal mobile e recusa da sessão antiga após a exclusão.

Não houve consulta remota para auditar nomes existentes; o preflight manual é
necessário para saber se há duplicatas no banco real. Geocodificação externa e
Realtime remoto dependem da configuração da instalação; seus testes utilizaram
simulação de GPS/reverse e o fallback de polling, respectivamente.

## Arquivos da entrega

- `.env.example`
- `docs/DISCOVERY-SUPPORT-MESSAGES.md`
- `docs/company-name-preflight.sql`
- `scripts/audit-discovery-support-messages.mjs`
- `scripts/planning-preview.mjs`
- `scripts/profile-reference-fixture.mjs`
- `src/app/(workspace)/conversas/page.tsx`
- `src/app/(workspace)/profissional/conversas/page.tsx`
- `src/app/(workspace)/profissional/layout.tsx`
- `src/app/api/company-name/route.ts`
- `src/app/api/location/route.ts`
- `src/app/auth/actions.ts`
- `src/app/buscar/page.tsx`
- `src/app/globals.css`
- `src/app/landing.module.css`
- `src/app/page.tsx`
- `src/app/provider-actions.ts`
- `src/app/sitedoamor/(panel)/clientes/documento/[id]/page.tsx`
- `src/app/sitedoamor/(panel)/clientes/page.tsx`
- `src/app/sitedoamor/(panel)/clientes/verificacao/page.tsx`
- `src/app/sitedoamor/(panel)/privacidade/page.tsx`
- `src/app/sitedoamor/(panel)/providers/[id]/page.tsx`
- `src/app/sitedoamor/sensitive-actions.ts`
- `src/components/admin/admin.module.css`
- `src/components/admin/new-company.tsx`
- `src/components/admin/sensitive-records.tsx`
- `src/components/company-name-input.tsx`
- `src/components/landing/catalog.ts`
- `src/components/landing/location-category.tsx`
- `src/components/landing/search.tsx`
- `src/components/landing/sections.tsx`
- `src/components/marketplace/conversations.tsx`
- `src/components/marketplace/message-inbox-live.tsx`
- `src/components/marketplace/portal.module.css`
- `src/components/marketplace/professional-navigation.tsx`
- `src/components/marketplace/profile-fields.tsx`
- `src/components/marketplace/provider-editor-legacy.tsx`
- `src/components/organization-fields.tsx`
- `src/components/sidebar.tsx`
- `src/components/workspace/context-navigation.tsx`
- `src/components/workspace/frame.tsx`
- `src/lib/admin-data.ts`
- `src/lib/admin-sensitive.ts`
- `src/lib/auth.ts`
- `src/lib/company-name.ts`
- `src/lib/marketplace/data.ts`
- `src/lib/message-events.ts`
- `src/lib/reverse-location.ts`
- `supabase/migrations/202610160002_decpro_discovery_support_messages.sql`
- `tests/discovery-support-messages.test.mjs`
- `tests/landing-continuation.test.mjs`
- `tests/marketplace-categories.test.mjs`
- `tests/marketplace.test.mjs`
- `tests/platform-controls.test.mjs`
- `tests/registration-publication.test.mjs`
- Evidências: `docs/audits/discovery-support-messages/` (capturas e relatório).
