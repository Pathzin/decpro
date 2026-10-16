# Hotfix dos controles da plataforma

## 1. Nova migration

`supabase/migrations/202610160001_decpro_platform_controls_hotfix.sql`, para aplicação manual **após `202610150002`**. A migration anterior não foi editada. SHA-256 antes/depois: `AF5605D9E8559EEF6078F3D5F07D34B1D12D8C87B8BC17D1EEAA378AA6C50D07`.

O hotfix assume tabelas, triggers, funções e wrappers existentes. Não cria tabelas, não recria triggers, não apaga dados e não altera os valores dos dois controles. Incorpora a correção emergencial do trigger manual sem reverter a configuração remota.

## 2. Arquivos desta correção

- `supabase/migrations/202610160001_decpro_platform_controls_hotfix.sql`.
- `src/lib/registration-access.ts`.
- `src/app/auth/actions.ts`.
- `src/lib/subscription.ts`.
- `src/app/aguardando-liberacao/page.tsx`.
- `src/lib/marketplace/demo.ts`.
- `src/app/cliente/actions.ts`.
- `src/app/comercial/actions.ts`.
- `src/app/contratos/actions.ts`.
- `src/app/conversation-actions.ts`.
- `src/app/eventos/novo/actions.ts`.
- `src/app/partnership-actions.ts`.
- `src/app/provider-actions.ts`.
- `src/app/trust-actions.ts`.
- `src/components/events/recommendations.tsx`.
- `src/components/events/event-wizard.tsx`.
- `src/lib/events/intake.ts`.
- `src/app/[category]/[region]/page.tsx`.
- `src/lib/growth/types.ts`.
- `src/app/sitedoamor/(panel)/configuracoes/page.tsx`.
- `src/components/admin/manual-registrations.tsx`.
- `tests/auth.test.mjs` — transportes passam a retornar o UUID previsto no contrato de criação de organização.
- `tests/platform-controls.test.mjs` — adaptação ao workspace explícito e reaplicação somente da migration corretiva.
- `tests/platform-controls-hotfix.test.mjs` — 16 testes adicionais agrupando os 29 cenários solicitados.
- `scripts/audit-platform-controls-hotfix.mjs`.
- Este relatório e evidências em `docs/audits/platform-controls-hotfix/`.

A árvore já continha alterações de pedidos anteriores, preservadas nesta entrega. Os testes regeneram o relatório local de performance existente; ele não representa uma alteração de comportamento do produto.

## 3–4. Problemas encontrados e correções

1. O trigger de concessão manual exigia admin também em transições SaaS. Agora identifica primeiro o modo manual e só depois exige admin, preenche concessão e audita. A autorização original da organização continua intacta.
2. A RPC sem argumentos escolhia uma organização por ordenação. Foi adicionada a assinatura explícita com membership; todos os callers atuais a usam. A versão antiga só funciona quando há exatamente uma organização distinta, permitindo atualização gradual sem escolha arbitrária.
3. O guard manual ignorava gravações sem `auth.uid()` e permitia cobrança com desafio administrativo. Agora o invariante vale também para admin, service role e processos internos. Pagamentos históricos existentes não são apagados nem reclassificados.
4. A página pública dependia de um wrapper real potencialmente nulo. Na implementação local anterior, zero reais normalmente já retornava um objeto vazio, e os demos funcionavam nesse caso. O hotfix elimina essa dependência por implementação explícita, sem converter falha de validação ou limite de leitura em permissão para mostrar demos.
5. O perfil público era montado por substituição de um trecho de código SQL armazenado. Agora sua implementação é explícita, com um único limite de leitura e composição dos mesmos campos públicos.
6. O bloqueio comercial dependia excessivamente do formato do identificador. As Server Actions agora rejeitam explicitamente `is_demo=true`, inclusive com UUID válido. A flag só pode negar uma operação; nunca concede autorização. Os controles existentes do banco continuam exigindo identidades e relacionamentos reais.
7. As recomendações do formulário de evento ofereciam seleção de um demo. Agora apresentam identificação e link de apresentação; não oferecem seleção ou contato comercial. O wizard e sua Server Action também rejeitam o vínculo demonstrativo.
8. O cabeçalho regional chamava o total combinado de profissionais públicos. Agora informa quantidade real e quantidade demonstrativa separadamente.

## 5. `decpro_registration_access`

Assinatura preferencial: `decpro_registration_access(p_organization_id uuid)`.

Exige `auth.uid()` e membership na organização informada. Retorna o modo específico; ausência de `organization_access` naquela organização continua significando SaaS legado, sem backfill.

No cadastro, usa o UUID retornado por `create_organization`. No onboarding e nas telas de espera/planos, usa `workspace.organization.id`, o mesmo contexto resolvido pelo workspace atual. Não foi criado um segundo seletor de organização nem reescrito o mecanismo geral de workspace.

A assinatura antiga sem argumento exige exatamente uma organização distinta. Zero ou múltiplas organizações geram negação e exigem identificação explícita do workspace.

## 6. Zero reais e demos

Categoria ativa + região compatível + controle ligado retornam cinco demos, mesmo sem profissionais reais. O hotfix foi testado inclusive substituindo o antigo helper de página real por uma resposta nula no banco local de teste.

As respostas públicas separam `real_total`, `demo_total`, `total` e `indexable`. O limite de 12 e a ordenação colocam todos os reais antes dos demos, inclusive entre páginas. Novas categorias ativas ganham cinco demos deterministicamente pelo gerador existente; categorias inativas não aparecem.

`indexable` considera apenas profissionais reais; o sitemap permanece baseado nas tabelas reais. Perfis de demonstração continuam `noindex` e não publicam schema de empresa real. Analytics atuais e legados continuam usando somente o total real. O gerador não participa de disponibilidade ou capacidade.

## 7. Perfil público

Implementação explícita, sem manipulação do corpo da função. A leitura valida o slug e consome o limite público antes de escolher qualquer ramo. Para reais, mantém o DTO público canônico, privacidade dos contatos/endereço/e-mail, parcerias aceitas, áreas, ordenação/paginação de portfólio e reviews reais válidas. Para demos, retorna somente o DTO demonstrativo isolado enquanto o controle estiver ligado.

Os testes com 15 imagens comparam as páginas 1 e 2 do novo perfil real com a implementação real preservada e confirmam igualdade dos DTOs, campos privados ocultos e reviews intactas.

## 8. RLS e grants

RLS continua habilitado nas tabelas novas. A migration revoga direitos de tabela e também eventuais direitos por coluna para `PUBLIC`, `anon`, `authenticated` e `service_role`.

Helpers e triggers permanecem sem `EXECUTE` para esses papéis. Demos são recebidos somente por RPCs oficiais. RPCs públicas de perfil, região e sitemap continuam para `anon`/`authenticated`; descoberta autenticada continua para `authenticated`; RPCs administrativas mantêm a verificação interna do desafio administrativo real. Nenhum novo acesso de service role foi concedido.

## 9. Acesso manual e pagamentos

A captura do modo na criação permanece inalterada; alternar o controle global não muda cadastros existentes. A concessão manual ativa a organização e registra autor/data, sem confirmar pagamento, contratar plano ou criar transação.

Para uma organização manual, nenhuma nova cobrança/assinatura paga pode ser produzida por admin, browser, RPC, service role ou manutenção sem usuário. A identidade da assinatura manual também não pode ser transferida para contornar o guard.

Operações legítimas de bloquear/liberar acesso permanecem disponíveis. O guard aceita o estado inicial sem cobrança, cancelamento sem cobrança e atualizações que preservam fatos de faturamento existentes. Linhas históricas pagas são conservadas. Ele **não** converte registros manuais em SaaS; uma eventual migração comercial futura precisa de um fluxo explícito e auditado, fora deste hotfix.

Metadados opcionais de WhatsApp são inspecionados via JSON; a migration não passa a depender de uma coluna opcional existir no schema remoto.

## 10–11. Administração e espera

`/sitedoamor/configuracoes` mantém os dois controles com textos solicitados, ATIVO/DESATIVADO, confirmação visual, Server Action protegida, RPC administrativa e revalidação do layout raiz.

`/sitedoamor/liberacoes?queue=manual` mostra profissional, organização, categoria, data e status, com liberação ou bloqueio/recusa pela RPC protegida. O status foi acrescentado explicitamente à tabela.

O profissional manual pendente vê “Seu cadastro foi recebido. Seu acesso ao DecPro está aguardando liberação.”, sem etapas de pagamento. Acesso direto a planos/workspace continua bloqueado. Após a concessão, o próximo acesso/refresh permite o workspace. O fluxo SaaS de plano → confirmação → ativação foi testado separadamente e preservado.

## 12–14. Validação

- `npm test`: **527 testes passaram**, sem falhas.
- Testes novos de hotfix: **16 passaram**.
- `npm run lint`: passou sem erros/avisos.
- `npm run build`: passou, com o aviso preexistente de fallback de Google Sans Flex.
- Chrome/Next de produção local: **10 verificações em 4 sessões isoladas**, sem erros de console/requisição. Inclui zero reais + cinco demos + noindex, depois um real com prioridade, cliente autenticado, controle OFF, liberação manual sem pagamento e manutenção do acesso após desligar o modo manual.

O banco de validação é PostgreSQL/PGlite local. O processo de navegador intercepta todo o transporte Supabase e o redireciona ao banco local. Nenhuma conta, organização, SQL ou pagamento de teste foi enviado ao Supabase remoto. As definições comerciais preexistentes são modeladas pela suíte do repositório; não foram inspecionadas remotamente nesta entrega.

Evidências: `docs/audits/platform-controls-hotfix/report.json`, capturas de tela e logs locais.

## 15. Git

Estado completo em `docs/audits/platform-controls-hotfix/git-status.txt`. Alterações anteriores foram preservadas. Não houve commit, push, deploy, rollback ou aplicação de SQL remoto.

## 16. SQL completo

O mesmo conteúdo integral também está no arquivo da migration indicado no item 1.

```sql
-- Manual hotfix AFTER 202610150002, including installations with the emergency
-- manual-access trigger fix. Preserve data, captured modes and both flag values.
begin;

create or replace function public.decpro_record_manual_access() returns trigger
language plpgsql security definer set search_path='' as $ begin
 if new.status is distinct from 'active' or old.status is not distinct from new.status then return new;end if;
 -- SaaS/legacy activation belongs to its existing flow, including maintenance.
 if not exists(select 1 from public.organization_access where organization_id=new.id and registration_mode='manual') then return new;end if;
 perform public.decpro_assert_platform_admin();
 update public.organization_access set granted_at=now(),granted_by=auth.uid() where organization_id=new.id and registration_mode='manual';
 insert into public.decpro_admin_activity(organization_id,actor_id,action,details)
 values(new.id,auth.uid(),'manual_access_granted',jsonb_build_object('source','manual'));
 return new;
end $;

create or replace function public.decpro_registration_access(p_organization_id uuid) returns text
language plpgsql stable security definer set search_path='' as $ begin
 if auth.uid() is null or p_organization_id is null or not exists(
  select 1 from public.organization_members where user_id=auth.uid() and organization_id=p_organization_id
 ) then raise exception 'Workspace membership required' using errcode='42501';end if;
 return coalesce((select registration_mode from public.organization_access where organization_id=p_organization_id),'saas');
end $;
-- Compatibility for older deployed callers: never choose among workspaces.
create or replace function public.decpro_registration_access() returns text
language plpgsql stable security definer set search_path='' as $ declare org uuid;n integer;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 select count(distinct organization_id),min(organization_id::text)::uuid into n,org from public.organization_members where user_id=auth.uid();
 if n<>1 then raise exception 'Explicit workspace required' using errcode='42501';end if;
 return public.decpro_registration_access(org);
end $;

create or replace function public.decpro_guard_manual_subscription() returns trigger
language plpgsql security definer set search_path='' as $ begin
 if tg_op='UPDATE' then
  if old.organization_id is distinct from new.organization_id and exists(select 1 from public.organization_access where organization_id in (old.organization_id,new.organization_id) and registration_mode='manual') then
   raise exception 'Manual subscription identity cannot change' using errcode='23514';
  end if;
 end if;
 if not exists(select 1 from public.organization_access where organization_id=new.organization_id and registration_mode='manual') then return new;end if;
 -- No role, JWT absence or administrative challenge bypasses this invariant.
 -- Historical paid rows are preserved, but their billing facts cannot be changed
 -- while the organization remains a manual registration.
 if tg_op='UPDATE' then
  if new.organization_id=old.organization_id and new.plan is not distinct from old.plan
   and new.payment_status is not distinct from old.payment_status
   and new.approved_at is not distinct from old.approved_at and new.approved_by is not distinct from old.approved_by
   and to_jsonb(new)->'whatsapp_started_at' is not distinct from to_jsonb(old)->'whatsapp_started_at' then return new;end if;
 end if;
 if new.plan is not null or new.payment_status::text not in ('awaiting_plan','cancelled') or new.payment_status is null
  or new.approved_at is not null or new.approved_by is not null or nullif(to_jsonb(new)->>'whatsapp_started_at','') is not null then
  raise exception 'Manual access cannot create paid subscription or billing' using errcode='23514';
 end if;
 return new;
end $;

-- Explicit implementation: a valid empty real result is still a demonstration
-- page. Invalid input and rate-limit failures remain NULL, never a demo bypass.
create or replace function public.decpro_public_local_page(p_category text,p_region text,p_page integer default 1) returns jsonb
language plpgsql volatile security definer set search_path='' as $
declare cat public.provider_categories;result jsonb;skip integer=(greatest(1,least(coalesce(p_page,1),100000))-1)*12;begin
 if p_category is null or length(p_category)>100 or p_region is null or length(p_region)>110
  or p_region!~'^[a-z0-9]+(-[a-z0-9]+)*-[a-z]{2}

**A migration de hotfix NÃO foi aplicada no Supabase remoto.**

  or not public.decpro_public_attempt('read_region',p_category||p_region) then return null;end if;
 select * into cat from public.provider_categories where active and (slug=p_category or seo_slug=p_category or p_category=any(aliases))
 order by (slug=p_category) desc,(seo_slug=p_category) desc,id limit 1;
 if cat.id is null then return null;end if;
 with real_rows as materialized(
  select p.id,p.professional_name,p.city,p.state from public.provider_profiles p
  where p.public_discovery and public.decpro_visible_provider(p.id) and p.category_id=cat.id
  and (public.decpro_region_slug(p.city,p.state)=p_region or exists(select 1 from public.provider_service_areas a where a.provider_id=p.id and public.decpro_region_slug(a.city,a.state)=p_region))
 ),demo_rows as materialized(
  select d as item from public.decpro_demo_providers() d where d->>'category_id'=cat.id
  and (d->>'region_slug'=p_region or exists(select 1 from jsonb_array_elements(d->'areas') a where public.decpro_region_slug(a->>'city',a->>'state')=p_region))
 ),candidates as(
  select 0 as kind,professional_name as label,id::text as key,null::jsonb as item from real_rows
  union all select 1,item->>'company',item->>'id',item from demo_rows
 ),page as(select * from candidates order by kind,label,key limit 12 offset skip),region as(
  select city,state from real_rows where public.decpro_region_slug(city,state)=p_region
  union all select a.city,a.state from public.provider_service_areas a join real_rows r on r.id=a.provider_id where public.decpro_region_slug(a.city,a.state)=p_region
  union all select item->>'city',item->>'state' from demo_rows where item->>'region_slug'=p_region
  union all select a->>'city',a->>'state' from demo_rows cross join lateral jsonb_array_elements(item->'areas') a where public.decpro_region_slug(a->>'city',a->>'state')=p_region
 )
 select jsonb_build_object('category',coalesce(cat.display_name,cat.name),'category_slug',cat.slug,'region_slug',p_region,
  'city',coalesce((select city from region limit 1),replace(left(p_region,length(p_region)-3),'-',' ')),'state',upper(right(p_region,2)),
  'real_total',(select count(*) from real_rows),'demo_total',(select count(*) from demo_rows),
  'total',(select count(*) from candidates),'indexable',(select count(*)>=3 from real_rows),
  'rows',coalesce((select jsonb_agg(case when kind=0 then public.decpro_public_provider_dto(key::uuid) else item end order by kind,label,key) from page),'[]')) into result;
 return result;
end $;

-- Explicit public DTO composition. Exactly one public rate-limit check covers
-- both branches; no source-text replacement and no fallback after a denied read.
create or replace function public.decpro_public_profile(p_slug text,p_page integer default 1) returns jsonb
language plpgsql volatile security definer set search_path='' as $ declare pid uuid;dto jsonb;begin
 if p_slug is null or length(p_slug)>100 or p_slug!~'^[a-z0-9]+(-[a-z0-9]+)*

**A migration de hotfix NÃO foi aplicada no Supabase remoto.**

  or not public.decpro_public_attempt('read_profile',left(p_slug,100)) then return null;end if;
 select id into pid from public.provider_profiles where public_slug=p_slug and public_discovery and public.decpro_visible_provider(id);
 if pid is null then return (select d from public.decpro_demo_providers() d where d->>'slug'=p_slug limit 1);end if;
 dto=public.decpro_public_provider_dto(pid);
 return dto||jsonb_build_object(
  'presentation',(select jsonb_build_object('team_about',p.team_about,'website',p.website,'commercial_email',case when p.public_email then p.commercial_email end,'public_address',case when p.address_visible then p.public_address end) from public.provider_profiles p where p.id=pid),
  'partners',coalesce((select jsonb_agg(x) from(select p.id,p.company_name,p.public_slug from public.provider_profiles p where p.public_discovery and public.decpro_visible_provider(p.id) and public.decpro_partners(pid,p.id) order by p.company_name,p.id limit 12) x),'[]'),
  'areas',coalesce((select jsonb_agg(x) from(select city,state from public.provider_service_areas where provider_id=pid order by city,state limit 100) x),'[]'),
  'portfolio_total',(select count(*) from public.provider_portfolio where provider_id=pid),
  'portfolio',coalesce((select jsonb_agg(x) from(select split_part(image_path,'/',2) as image,caption from public.provider_portfolio where provider_id=pid order by position,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12) x),'[]'),
  'reviews',coalesce((select jsonb_agg(x) from(select rating,comment,created_at,'Cliente DecPro'::text as author from public.provider_reviews where provider_id=pid and status='active' and public.decpro_review_valid(id) order by created_at desc,id limit 12) x),'[]'));
end $;

alter table public.platform_settings enable row level security;
alter table public.organization_access enable row level security;
revoke all on public.platform_settings,public.organization_access from public,anon,authenticated,service_role;
do $ declare c record;f record;begin
 -- A table REVOKE alone does not remove independently granted column rights.
 for c in select attrelid::regclass as relation,attname from pg_attribute where attrelid in ('public.platform_settings'::regclass,'public.organization_access'::regclass) and attnum>0 and not attisdropped loop
  execute format('revoke select(%I),insert(%I),update(%I),references(%I) on %s from public,anon,authenticated,service_role',c.attname,c.attname,c.attname,c.attname,c.relation);
 end loop;
 for f in select oid::regprocedure as signature,proname from pg_proc where pronamespace='public'::regnamespace and proname in (
  'decpro_admin_platform_settings','decpro_admin_set_platform_setting','decpro_capture_registration_mode','decpro_registration_access','decpro_record_manual_access','decpro_admin_set_workspace_access','decpro_guard_manual_subscription','decpro_admin_manual_registrations',
  'decpro_demo_providers','decpro_rank_real_catalog_providers','decpro_real_public_local_page','decpro_real_public_profile','decpro_rank_catalog_providers',
  'decpro_public_local_page','decpro_public_profile','decpro_public_index_page','decpro_discover_catalog_providers','decpro_discover_trusted_providers','decpro_discover_catalog_preview') loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
  if f.proname in ('decpro_public_local_page','decpro_public_profile','decpro_public_index_page') then
   execute format('grant execute on function %s to anon,authenticated',f.signature);
  elsif f.proname in ('decpro_admin_platform_settings','decpro_admin_set_platform_setting','decpro_registration_access','decpro_admin_set_workspace_access','decpro_admin_manual_registrations','decpro_discover_catalog_providers','decpro_discover_trusted_providers','decpro_discover_catalog_preview') then
   execute format('grant execute on function %s to authenticated',f.signature);
  end if;
 end loop;
end $;
notify pgrst,'reload schema';
commit;
```

## 17. Confirmação

**A migration de hotfix NÃO foi aplicada no Supabase remoto.**
