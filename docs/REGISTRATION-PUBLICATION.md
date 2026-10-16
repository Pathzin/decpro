# Cadastro, categorias e publicação — 15/10/2026

## 1. Causas encontradas

Foram reproduzidos defeitos na cadeia atual, sem presumir o estado de um cadastro
específico do banco remoto:

1. `/cadastro/decoradora`, destino real da escolha “Profissional”, só cadastrava
   Auth, empresa e nome. Não solicitava nem persistia a categoria em `provider_profiles`.
2. O switch principal do editor gravava somente `active`. A busca pública exige
   **também `public_discovery`**, autorização que ficava em outro formulário na aba
   Equipe e contatos. Salvar o perfil ativo retornava sucesso sem publicá-lo sem login.
3. Visitantes recebiam `catalog-snapshot.json`, gerado a partir das migrations;
   categorias adicionadas depois no catálogo real não chegavam à busca pública.
4. O catálogo não tinha o alias “fotografia” para “Fotógrafos”. A busca por esse
   termo não encontrava a categoria, embora o ID canônico estivesse correto.
5. A comparação regional pública não compartilhava a normalização completa de
   Unicode/cidade/UF usada pelo marketplace autenticado.
6. Havia um componente antigo de destaques, atualmente fora da composição principal,
   tentando SELECT anônimo de `provider_profiles`; ele agora usa o RPC/DTO público.

`active=true` com `public_discovery=false` não é um erro de RLS: representa um perfil
restrito ao marketplace autenticado. Essa escolha anterior **não foi convertida
automaticamente em autorização pública**.

## 2. Antes e depois

Antes: cadastro sem categoria → perfil preenchido e `active=true` → sucesso genérico →
RPC público rejeita por falta de autorização `public_discovery` ou consulta sequer
resolve a categoria de um catálogo estático.

Depois: categoria ativa obrigatória → rascunho privado único vinculado à organização →
editor recupera a categoria persistida e lista pendências → clique explícito em
**Publicar perfil** → gravação e consentimento público numa única transação → consultas
públicas existentes retornam o DTO real imediatamente em buscas compatíveis.

O cadastro continua usando o fluxo atual de empresa, planos e liberação. Organização
`pending` pode receber apenas o rascunho por uma operação restrita; continua sem poder
usar o painel ativo ou publicar. Não foi criada uma aprovação administrativa nova.

## 3. Regra única e campos

- `decpro_provider_presentation_missing(jsonb)` valida nome profissional e empresa
  com 2–150 caracteres, categoria ativa, cidade base com 2–100 caracteres e UF brasileira.
- `decpro_provider_publication_missing(uuid)` acrescenta autorização da organização
  ativa ou da conta proprietária independente, incluindo bloqueio no Auth.
- `decpro_visible_provider(uuid)` exige `active=true` e nenhuma pendência dessa regra.
- Os RPCs/DTOs anônimos existentes continuam exigindo **também `public_discovery=true`**.
- Slug continua gerado pelo trigger existente, válido e único pela constraint/índice
  existentes. A edição explícita mantém validação e trata endereço duplicado.
- Telefone, WhatsApp, foto, portfólio, preço, descrição, agenda, avaliação ou verificação
  não se tornaram requisitos para publicar. Contatos seguem consentimentos individuais.

No cadastro, o único campo obrigatório acrescentado foi **categoria principal**.
O schema possui uma FK `provider_profiles.category_id`; não suporta categorias adicionais
por profissional, portanto não foi criado um sistema paralelo.

## 4. Persistência, catálogo e privacidade

A categoria é validada no banco antes de alterar a sessão anterior. Após validar a
identidade recém-criada, `decpro_initialize_workspace_provider` grava a FK canônica
no rascunho da única organização da conta. Usa o mesmo lock da organização dos fluxos
de primeiro save/upload, reutiliza perfil existente e não troca uma categoria já salva.
Metadata Auth ajuda na retomada do onboarding, mas não substitui a associação no Postgres.

Cadastro, onboarding e landing recebem as categorias ativas atuais por
`decpro_public_category_page`, paginado em 200 linhas. Esse RPC expõe apenas os metadados
de navegação, não concede SELECT de tabela e usa a proteção de leitura pública já existente.
O marketplace autenticado continua lendo a mesma tabela por suas permissões existentes.
Sem catálogo disponível, aparece erro: não há fallback para snapshot em produção.

Os aliases adicionados nesta migration são apenas vocabulário do catálogo, anexados
sem substituir nomes, IDs, slugs ou aliases personalizados. Categorias futuras e seus
aliases entram pelo mesmo catálogo/RPC; nenhuma lista de categorias foi adicionada ao frontend.

`decpro_save_publish_provider` reutiliza `decpro_save_provider` e
`decpro_set_public_provider`. Uma publicação inválida desfaz a transação, inclusive
alterações de regiões. Salvar normalmente conserva o consentimento anterior; publicar
explicitamente ativa marketplace e descoberta pública, sem ativar telefone/WhatsApp.

A consulta pública continua usando `decpro_public_local_page`, `decpro_public_profile`
e `decpro_public_provider_dto`. Categoria e região apenas refinam a mesma fonte pública.
RLS, grants das funções existentes, capacidade/reservas, contratos e finanças foram preservados.
Os helpers novos internos não possuem EXECUTE para anon/authenticated/service_role.

## 5. Cache e dados de teste

O catálogo passou a ser vivo para visitantes também. `React.cache` é compartilhamento
por requisição, sem cache global de sessão ou providers. Publicação/permissões revalidam
a landing, painel cliente, perfil público e páginas regionais.

Não foram encontrados imports de fixtures ou fallback de profissionais fictícios no
caminho de produção. `catalog-snapshot.json` contém somente metadados históricos e
ficou fora dos imports do aplicativo. `public/data` contém municípios/UF e licença,
não perfis profissionais. Fotos institucionais e o checklist demonstrativo continuam
claramente identificados; não são dados do visitante ou portfólio de um profissional real.

Os scripts de auditoria carregam fixtures apenas em processos Next isolados, via um
preload explícito de QA, fora de `npm run start/build`. A configuração local inspecionada
não contém `DECPRO_AUDIT_API` nem `NODE_OPTIONS` carregando fixtures.

Foi tentada consulta remota **somente de leitura**, imprimindo apenas condição de acesso
e sem expor chaves. O projeto configurado respondeu `403/42501`. Assim, **não foi possível
confirmar ou classificar registros de teste no Supabase remoto**, nem verificar a
configuração da Vercel. Não se pode concluir que um nome visto em produção seja fixture
do frontend; pode ser um cadastro persistido no banco. Nenhum registro remoto foi alterado
ou apagado, e a limpeza continua para outra etapa.

## 6. Arquivos desta etapa

Código:

- `src/app/cadastro/decoradora/page.tsx`
- `src/app/onboarding/page.tsx`
- `src/app/auth/actions.ts`
- `src/components/professional-category-field.tsx`
- `src/app/(workspace)/perfil-publico/page.tsx`
- `src/app/(workspace)/profissional/perfil/page.tsx`
- `src/components/marketplace/profile-fields.tsx`
- `src/components/marketplace/profile-editor.module.css`
- `src/app/provider-actions.ts`
- `src/app/growth-actions.ts`
- `src/lib/marketplace/publication.ts`
- `src/lib/marketplace/categories.ts`
- `src/lib/marketplace/data.ts`
- `src/components/landing/catalog-data.ts`
- `src/components/landing/catalog.ts`
- `src/components/landing/search.tsx`
- `src/components/landing/search-results.tsx`
- `src/components/landing/continuation.tsx`
- `src/components/landing/featured-providers.tsx`
- `supabase/migrations/202610150001_decpro_registration_publication.sql`

Testes/auditoria:

- `tests/registration-publication.test.mjs`
- `tests/auth.test.mjs`
- `tests/landing-reference.test.mjs`
- `tests/provider-preview.test.mjs`
- `tests/marketplace-publication.test.mjs`
- `tests/macrophase-fixture.mjs`
- `scripts/profile-reference-fixture.mjs`
- `scripts/landing-audit-fixture.mjs`
- `scripts/audit-registration-publication.mjs`
- Este relatório e `docs/audits/registration-publication/`.

Nenhuma migration antiga, arquivo de ambiente, fluxo de upload ou sidebar foi alterado.
Não houve commit, push, deploy, reset nem aplicação remota de migration.

## 7. Testes e evidências

Os testes usam PostgreSQL local (PGlite) com as migrations e os RPCs/RLS reais.
Auth/SDK/estrutura comercial preexistente têm modelos isolados de teste; isso não
equivale a autenticação com contas reais do Supabase de produção.

- Cadastro real pela Server Action → categoria Fotografia → FK persistida no rascunho único.
- Categoria vazia/inativa/inventada não encerra sessão anterior nem cria conta.
- Pending continua privado e impedido de publicar; organização ativa pode publicar.
- Perfil publicado aparece; rascunho, marketplace-only, inativo e bloqueado não aparecem.
- Buffet e categoria futura usam o mesmo motor sem alteração de frontend.
- Cidade base, área atendida e Unicode/acentos/UF corretos; categoria/região incompatíveis excluídas.
- Outro profissional não altera/publica perfil alheio; proprietário bloqueado não republica.
- Anônimo não lê tabelas privadas/helpers; DTO não contém campos internos/contatos sem consentimento.
- Erro de publicação reverte tudo; publicação preserva privacidade individual dos contatos.
- Catálogo paginado completo e falha explícita sem snapshot; import graph sem fixtures de produção.
- Migration nova aplicada uma vez em banco local anterior: sem alteração de providers,
  sem expansão de ACL existente e sem alteração de funções de capacidade/ranking.

Chrome: dois processos/perfis isolados, profissional e visitante sem cookies, Next de
produção e transporte Supabase inteiramente local. Oito verificações de integração
passaram: seletor dinâmico, categoria persistida/pendências, publicação real pela Action,
mobile 390px, busca por “fotografia” em Assis/SP, perfil/F5, visibilidade OFF e categoria
futura criada após o build. Zero erros de console, Network ou respostas HTTP >=400.

Resultado final: **`npm test`: 500/500 aprovados**; **`npm run lint`: sem erros ou
avisos**; **`npm run build`: aprovado**. O Next mantém somente o aviso anterior de
fallback da fonte Google Sans Flex, sem impedir a compilação.

Evidências: [relatório de navegador](audits/registration-publication/report.json),
[desktop](audits/registration-publication/profile-desktop.png),
[mobile](audits/registration-publication/profile-mobile.png).

## 8. Teste manual no seu ambiente

1. Confira que a sequência anterior já foi aplicada até `202610140003`. **Não reexecute
   migrations antigas.** Aplique manualmente somente a nova migration abaixo antes
   de usar este código. Nenhuma migration foi aplicada por esta tarefa no seu Supabase.
2. Abra `/cadastro`, escolha Profissional; o destino existente é `/cadastro/decoradora`.
3. Selecione Fotógrafos em “Qual é a sua área de atuação?” e complete o cadastro atual.
4. Conclua as etapas existentes de planos/liberação. Enquanto a organização estiver
   pending/blocked, o rascunho permanece privado e não publica.
5. Com a organização autorizada, abra `/perfil-publico`. Confira Fotógrafos já selecionado.
6. Informe nome profissional, empresa, cidade base e UF. Adicione regiões extras se desejar;
   fotos, portfólio, telefone e agenda são opcionais para descoberta.
7. Confira as pendências e clique **Publicar perfil**. Deve aparecer “Publicado na busca pública”
   e “Ver meu perfil público”. Isso é diferente de apenas Salvar perfil/ativar marketplace.
8. Abra uma janela anônima, sem login, no mesmo ambiente/projeto. Na landing pesquise
   “fotografia” + “Assis - SP” (ou a cidade/UF que você salvou).
9. Confira o card real, abra o perfil e dê F5. Confira também uma região extra compatível.
10. Pesquise uma categoria/cidade incompatível: esse profissional não deve aparecer ali.
11. Na janela profissional, desative o switch e clique Salvar perfil. Refaça/F5 a consulta
    anônima: o perfil deve desaparecer. Publicar novamente deve torná-lo elegível outra vez.
12. Para categoria futura, crie/ative a categoria no catálogo administrativo existente,
    escolha-a no cadastro/editor e publique; a landing deve oferecê-la sem mudar código.

## 9. Migration nova — conteúdo integral

Necessária para catálogo anônimo restrito, rascunho com categoria em organização pending,
validação/transação de publicação e normalização regional compartilhada. Não há tabela
paralela, publicação retroativa ou alteração de providers existentes. O único ajuste de
dados existentes é o acréscimo não destrutivo dos aliases de pesquisa no catálogo.

```sql
-- Apply manually AFTER 202610140003. No provider data is changed or published.
-- Reuse the single category FK, profiles, service areas, consent and public DTOs.
begin;

-- Search vocabulary belongs to the catalog, never frontend category arrays.
-- Append missing equivalents only; retain IDs, names, slugs and custom aliases.
update public.provider_categories c set aliases=c.aliases||array(
 select alias from unnest(v.aliases) alias where not exists(
  select 1 from unnest(c.aliases) existing where public.decpro_catalog_search(existing)=public.decpro_catalog_search(alias)))
from (values ('photographer',array['fotografia']::text[]),('filmmaker',array['filmagem','vídeo']::text[]),
 ('decorator',array['decoração']::text[]),('venue',array['espaço para eventos']::text[])) v(id,aliases)
where c.id=v.id;

-- Public navigation metadata only. Anonymous table SELECT remains revoked.
create function public.decpro_public_category_page(p_page integer default 1,p_category text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;page_number integer=greatest(1,least(coalesce(p_page,1),100000));begin
 if length(p_category)>40 or not public.decpro_public_attempt('read_region','catalog:'||page_number::text) then
  raise exception 'Catálogo temporariamente indisponível' using errcode='22023';end if;
 with filtered as(select id,name,display_name,slug,seo_slug,aliases,icon,sort_order,active,is_featured,description
  from public.provider_categories where active and (p_category is null or id=p_category)),
 page as(select * from filtered order by sort_order,id limit 200 offset(page_number-1)*200)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by sort_order,id) from page),'[]')) into result;
 return result;
end $$;

-- Registration may create ONLY an inactive draft for the caller's own existing
-- workspace. Pending organizations keep their established access/payment gate.
create function public.decpro_initialize_workspace_provider(p_category text) returns uuid
language plpgsql security definer set search_path='' as $$
declare org uuid;pid uuid;existing_category text;begin
 if auth.uid() is null or not exists(select 1 from public.provider_categories where id=p_category and active)
  or exists(select 1 from auth.users u where u.id=auth.uid() and (to_jsonb(u)->>'banned_until')::timestamptz>now()) then
  raise exception 'Categoria ativa e conta autorizada obrigatórias' using errcode='42501';end if;
 if (select count(*) from public.organization_members where user_id=auth.uid())<>1 then
  raise exception 'Workspace único da conta obrigatório' using errcode='42501';end if;
 select o.id into org from public.organizations o join public.organization_members m on m.organization_id=o.id
 where m.user_id=auth.uid() and o.status in ('pending','active') for update of o;
 if org is null then raise exception 'Workspace autorizado obrigatório' using errcode='42501';end if;
 select id,category_id into pid,existing_category from public.provider_profiles where organization_id=org for update;
 if pid is not null then
  if existing_category is distinct from p_category then
   if existing_category is not null or (select active from public.provider_profiles where id=pid) then
    raise exception 'Edite a categoria no perfil existente' using errcode='23514';end if;
   update public.provider_profiles set category_id=p_category where id=pid;
  end if;
  return pid;
 end if;
 insert into public.provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active)
 select o.id,p_category,case when length(trim(p.full_name)) between 2 and 150 then trim(p.full_name) end,o.name,null,null,false
 from public.organizations o left join public.profiles p on p.id=auth.uid() where o.id=org returning id into pid;
 return pid;
end $$;

-- One readiness rule, reused by visibility and all publication entry points.
-- Nothing private is returned to anonymous callers (this helper has no grant).
create function public.decpro_provider_presentation_missing(p_data jsonb) returns text[]
language sql stable security definer set search_path='' as $$
 select array_remove(array[
  case when length(trim(coalesce(p_data->>'professional_name',''))) not between 2 and 150 then 'nome profissional' end,
  case when length(trim(coalesce(p_data->>'company_name',''))) not between 2 and 150 then 'nome da empresa' end,
  case when not exists(select 1 from public.provider_categories where id=p_data->>'category_id' and active) then 'categoria ativa' end,
  case when length(trim(coalesce(p_data->>'city',''))) not between 2 and 100 then 'cidade base' end,
  case when p_data->>'state' is null or (p_data->>'state')<>all(array['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']) then 'UF válida' end
 ]::text[],null);
$$;
create function public.decpro_provider_publication_missing(p_provider uuid) returns text[]
language sql stable security definer set search_path='' as $$
 select coalesce((select public.decpro_provider_presentation_missing(to_jsonb(p))||array_remove(array[
  case when p.organization_id is not null and o.status is distinct from 'active' then 'organização com acesso ativo' end,
  case when p.organization_id is null and (u.id is null or (to_jsonb(u)->>'banned_until')::timestamptz>now()) then 'conta profissional autorizada' end
 ]::text[],null) from public.provider_profiles p
 left join public.organizations o on o.id=p.organization_id left join auth.users u on u.id=p.owner_user_id
 where p.id=p_provider),array['perfil profissional']::text[]);
$$;
create or replace function public.decpro_visible_provider(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.provider_profiles where id=p_id and active
  and cardinality(public.decpro_provider_publication_missing(id))=0);
$$;

-- Retain the explicit anonymous-discovery consent and independent contact
-- privacy flags. A successful publish can no longer authorize an invalid draft.
create or replace function public.decpro_set_public_provider(p_provider uuid,p_slug text,p_discovery boolean,p_phone boolean,p_whatsapp boolean)
returns void language plpgsql security definer set search_path='' as $$
declare missing text[];begin
 if not public.decpro_manage_provider(p_provider) or exists(select 1 from auth.users u where u.id=auth.uid() and (to_jsonb(u)->>'banned_until')::timestamptz>now()) then raise exception 'Provider access denied' using errcode='42501';end if;
 perform 1 from public.provider_profiles where id=p_provider for update;
 if p_discovery then
  missing=public.decpro_provider_publication_missing(p_provider);
  if not (select active from public.provider_profiles where id=p_provider) then missing=array_append(missing,'ativar perfil no marketplace');end if;
  if cardinality(missing)>0 then raise exception 'Para publicar seu perfil, complete: %',array_to_string(missing,', ') using errcode='23514';end if;
 end if;
 update public.provider_profiles set public_slug=coalesce(nullif(trim(p_slug),''),public_slug),
  public_discovery=coalesce(p_discovery,false),public_phone=coalesce(p_phone,false),public_whatsapp=coalesce(p_whatsapp,false) where id=p_provider;
end $$;

-- Save + explicit publish is one transaction. Ordinary saves preserve existing
-- discovery consent; no old marketplace-only profile is published implicitly.
create function public.decpro_save_publish_provider(p_data jsonb,p_organization uuid default null,p_id uuid default null,p_publish boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid;p public.provider_profiles;missing text[];begin
 if auth.uid() is null or exists(select 1 from auth.users u where u.id=auth.uid() and (to_jsonb(u)->>'banned_until')::timestamptz>now())
  or (p_id is not null and not public.decpro_manage_provider(p_id))
  or (p_id is null and (p_organization is null or not public.decpro_can_operate(p_organization))) then
  raise exception 'Provider access denied' using errcode='42501';end if;
 if p_publish then
  missing=public.decpro_provider_presentation_missing(p_data);
  if cardinality(missing)>0 then raise exception 'Para publicar seu perfil, complete: %',array_to_string(missing,', ') using errcode='23514';end if;
 end if;
 if p_publish then p_data=jsonb_set(p_data,'{active}','true');end if;
 pid=public.decpro_save_provider(p_data,p_organization,p_id);
 select * into p from public.provider_profiles where id=pid for update;
 if p_publish then
  perform public.decpro_set_public_provider(pid,p.public_slug,true,p.public_phone,p.public_whatsapp);
 elsif p.active and p.public_discovery then
  missing=public.decpro_provider_publication_missing(pid);
  if cardinality(missing)>0 then raise exception 'Para publicar seu perfil, complete: %',array_to_string(missing,', ') using errcode='23514';end if;
 end if;
 return pid;
end $$;

-- The public regional RPC uses this function for BOTH base city and service
-- areas. Keep original spelling; normalize accents/Unicode/UF for comparison.
create or replace function public.decpro_region_slug(p_city text,p_state text) returns text
language sql immutable set search_path='' as $$
 select trim(both '-' from regexp_replace(public.decpro_marketplace_city(p_city),'[^a-z0-9]+','-','g'))||'-'||lower(trim(p_state));
$$;

revoke all on function public.decpro_public_category_page(integer,text) from public,anon,authenticated,service_role;
grant execute on function public.decpro_public_category_page(integer,text) to anon,authenticated;
revoke all on function public.decpro_initialize_workspace_provider(text) from public,anon,authenticated,service_role;
grant execute on function public.decpro_initialize_workspace_provider(text) to authenticated;
revoke all on function public.decpro_provider_publication_missing(uuid) from public,anon,authenticated,service_role;
revoke all on function public.decpro_provider_presentation_missing(jsonb) from public,anon,authenticated,service_role;
revoke all on function public.decpro_save_publish_provider(jsonb,uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.decpro_save_publish_provider(jsonb,uuid,uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
```
