-- Additive administrative console. Existing commercial RPCs remain unchanged.
begin;
create function public.decpro_assert_platform_admin() returns void language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.platform_admins p where p.user_id=auth.uid() and (to_jsonb(p)->>'is_admin') is distinct from 'false') then raise exception 'Administrative access denied' using errcode='42501'; end if;
end $$;
revoke all on function public.decpro_assert_platform_admin() from public,anon,authenticated;

-- Private view lets PostgreSQL push predicates into joins; never exposed to clients.
create view public.decpro_admin_companies_source as
 select o.id as organization_id,o.name::text as organization_name,o.status::text as organization_status,o.created_at as organization_created_at,o.document_number::text,o.phone::text,o.office_address::text,
 owner.full_name as owner_full_name,owner.email as owner_email,s.plan::text as subscription_plan,coalesce(s.payment_status::text,'awaiting_plan') as payment_status,s.approved_at as payment_approved_at
 from public.organizations o
 left join lateral(select coalesce(p.full_name,u.raw_user_meta_data->>'full_name')::text as full_name,u.email::text as email
  from public.organization_members m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=u.id
  where m.organization_id=o.id order by case when coalesce(to_jsonb(m)->>'role','') in ('owner','admin') then 0 else 1 end,u.created_at,u.id limit 1) owner on true
 left join public.subscriptions s on s.organization_id=o.id;
revoke all on public.decpro_admin_companies_source from public,anon,authenticated;

create function public.decpro_admin_companies(p_page integer default 1,p_search text default '',p_status text default '',p_payment text default '',p_plan text default '',p_from date default null,p_until date default null,p_queue text default '')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; begin
 perform public.decpro_assert_platform_admin();
 with filtered as(select * from public.decpro_admin_companies_source c where
 (coalesce(p_search,'')='' or concat_ws(' ',c.organization_name,c.owner_full_name,c.owner_email,c.document_number,c.phone) ilike '%'||left(p_search,100)||'%')
 and (coalesce(p_status,'')='' or c.organization_status=p_status)
 and (coalesce(p_payment,'')='' or c.payment_status=p_payment)
 and (coalesce(p_plan,'')='' or c.subscription_plan=p_plan)
 and (p_from is null or c.organization_created_at >= (p_from::timestamp at time zone 'America/Sao_Paulo'))
 and (p_until is null or c.organization_created_at < ((p_until+1)::timestamp at time zone 'America/Sao_Paulo'))
 and (coalesce(p_queue,'')='' or (p_queue='awaiting_plan' and c.organization_status='pending' and c.payment_status='awaiting_plan') or (p_queue='awaiting_payment' and c.organization_status='pending' and c.payment_status='awaiting_payment') or (p_queue='ready' and c.organization_status='pending' and c.payment_status='paid') or (p_queue='blocked' and c.organization_status='blocked'))),
 page as(select * from filtered order by organization_created_at desc,organization_id limit 25 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*25)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]'::jsonb)) into result;
 return result;
end $$;

create function public.decpro_admin_people(p_kind text,p_page integer default 1,p_search text default '',p_status text default '')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; begin
 perform public.decpro_assert_platform_admin();
 if p_kind not in ('users','clients') then raise exception 'Invalid resource'; end if;
 if p_kind='users' then
  with filtered as(select u.id,coalesce(p.full_name,u.raw_user_meta_data->>'full_name') as name,u.email,o.name as company,o.status as status,u.created_at,
   case when exists(select 1 from public.platform_admins a where a.user_id=u.id) then 'Administrador da plataforma' else coalesce(to_jsonb(m)->>'role','Membro') end as role
   from auth.users u left join public.profiles p on p.id=u.id left join public.organization_members m on m.user_id=u.id left join public.organizations o on o.id=m.organization_id
   where (coalesce(p_search,'')='' or concat_ws(' ',p.full_name,u.raw_user_meta_data->>'full_name',u.email,o.name) ilike '%'||left(p_search,100)||'%') and (coalesce(p_status,'')='' or o.status=p_status)),
  page as(select * from filtered order by created_at desc,id,company limit 25 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*25)
  select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]'::jsonb)) into result;
 else
  with filtered as(select c.id,c.full_name as name,c.email,c.phone,o.name as company,o.status as status,c.created_at from public.clients c join public.organizations o on o.id=c.organization_id
   where (coalesce(p_search,'')='' or concat_ws(' ',c.full_name,c.email,o.name) ilike '%'||left(p_search,100)||'%') and (coalesce(p_status,'')='' or o.status=p_status)),
  page as(select * from filtered order by created_at desc,id limit 25 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*25)
  select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]'::jsonb)) into result;
 end if; return result;
end $$;

create function public.decpro_admin_metrics(p_from date default null,p_until date default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; begin
 perform public.decpro_assert_platform_admin();
 with orgs as(select id,status,created_at from public.organizations where (p_from is null or created_at>=p_from::timestamp at time zone 'America/Sao_Paulo') and (p_until is null or created_at<(p_until+1)::timestamp at time zone 'America/Sao_Paulo')),
 paid as(select s.plan,s.approved_at,case s.plan when 'monthly' then 49.90 when 'quarterly' then 139.99 when 'annual' then 579.90 else 0 end as amount from public.subscriptions s where s.payment_status='paid' and (p_from is null or s.approved_at>=p_from::timestamp at time zone 'America/Sao_Paulo') and (p_until is null or s.approved_at<(p_until+1)::timestamp at time zone 'America/Sao_Paulo')),
 distribution as(select plans.plan,count(o.id) as count from (values('monthly'),('quarterly'),('annual')) plans(plan) left join public.subscriptions s on s.plan=plans.plan left join orgs o on o.id=s.organization_id group by plans.plan),
 months as(select generate_series(greatest(date_trunc('month',coalesce(p_from,current_date-interval '5 months')::timestamp),date_trunc('month',coalesce(p_until,current_date)::timestamp)-interval '23 months'),date_trunc('month',coalesce(p_until,current_date)::timestamp),interval '1 month') as month),
 growth as(select to_char(m.month,'YYYY-MM') as month,count(o.id) as companies from months m left join orgs o on o.created_at>=m.month at time zone 'America/Sao_Paulo' and o.created_at<(m.month+interval '1 month') at time zone 'America/Sao_Paulo' group by m.month order by m.month)
 select jsonb_build_object('companies',(select count(*) from orgs),'active',(select count(*) from orgs where status='active'),'pending',(select count(*) from orgs where status='pending'),'blocked',(select count(*) from orgs where status='blocked'),
 'users',(select count(*) from auth.users),'clients',(select count(*) from public.clients),'events',(select count(*) from public.events),'awaiting_payment',(select count(*) from public.subscriptions where payment_status='awaiting_payment'),
 'ready',(select count(*) from public.organizations o join public.subscriptions s on s.organization_id=o.id where o.status='pending' and s.payment_status='paid'),
 'paid',(select count(*) from paid),'revenue',(select coalesce(sum(amount),0) from paid),'plans',coalesce((select jsonb_agg(distribution) from distribution),'[]'::jsonb),'growth',coalesce((select jsonb_agg(growth) from growth),'[]'::jsonb)) into result;
 return result;
end $$;

create table public.decpro_admin_activity(id uuid primary key default gen_random_uuid(),organization_id uuid references public.organizations(id) on delete set null,actor_id uuid references auth.users(id) on delete set null,action text not null,details jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
alter table public.decpro_admin_activity enable row level security;
revoke all on public.decpro_admin_activity from public,anon,authenticated;
create index decpro_admin_activity_org on public.decpro_admin_activity(organization_id,created_at desc,id);
create index decpro_admin_activity_payment on public.decpro_admin_activity(created_at desc,id) where action='payment_confirmed';
create function public.decpro_record_admin_activity() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='organizations' then
  if old.status is distinct from new.status then insert into public.decpro_admin_activity(organization_id,actor_id,action,details) values(new.id,auth.uid(),'access_'||new.status,jsonb_build_object('previous',old.status,'status',new.status)); end if;
 else
  if tg_op='INSERT' or old.payment_status is distinct from new.payment_status or old.plan is distinct from new.plan then
   insert into public.decpro_admin_activity(organization_id,actor_id,action,details) values(new.organization_id,auth.uid(),case when new.payment_status='paid' and (tg_op='INSERT' or old.payment_status is distinct from new.payment_status) then 'payment_confirmed' else 'subscription_updated' end,jsonb_build_object('plan',new.plan,'payment_status',new.payment_status));
  end if;
 end if; return new;
end $$;
revoke all on function public.decpro_record_admin_activity() from public,anon,authenticated;
create trigger decpro_admin_access_log after update of status on public.organizations for each row execute function public.decpro_record_admin_activity();
create trigger decpro_admin_subscription_log after insert or update on public.subscriptions for each row execute function public.decpro_record_admin_activity();

create function public.decpro_admin_payment_history(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; begin
 perform public.decpro_assert_platform_admin();
 with filtered as(select h.id,h.organization_id,o.name,h.created_at,h.details->>'plan' as plan from public.decpro_admin_activity h left join public.organizations o on o.id=h.organization_id where h.action='payment_confirmed'),
 page as(select * from filtered order by created_at desc,id limit 25 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*25)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]'::jsonb)) into result;
 return result;
end $$;
create function public.decpro_admin_invite_available(p_email text) returns boolean language plpgsql stable security definer set search_path='' as $$
begin
 perform public.decpro_assert_platform_admin();
 return p_email is not null and length(p_email) between 3 and 254 and not exists(select 1 from auth.users where lower(email)=lower(trim(p_email)));
end $$;

create function public.decpro_admin_company_detail(p_id uuid,p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; begin
 perform public.decpro_assert_platform_admin();
 select jsonb_build_object('company',to_jsonb(c),'counts',jsonb_build_object('clients',(select count(*) from public.clients where organization_id=p_id),'events',(select count(*) from public.events where organization_id=p_id),'inventory',(select count(*) from public.inventory_items where organization_id=p_id),'suppliers',(select count(*) from public.suppliers where organization_id=p_id),'quotes',(select count(*) from public.quotes where organization_id=p_id)),
 'history_total',(select count(*) from public.decpro_admin_activity where organization_id=p_id),'history',coalesce((select jsonb_agg(h) from (select action,details,created_at from public.decpro_admin_activity where organization_id=p_id order by created_at desc,id limit 25 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*25) h),'[]'::jsonb)) into result from public.decpro_admin_companies_source c where c.organization_id=p_id;
 return result;
end $$;

create function public.decpro_admin_create_company(p_user_id uuid,p_name text,p_full_name text,p_phone text,p_document_number text,p_office_address text,p_plan text default null,p_status text default 'pending') returns uuid language plpgsql security definer set search_path='' as $$
declare org_id uuid; begin
 perform public.decpro_assert_platform_admin();
 if p_user_id=auth.uid() or exists(select 1 from public.organization_members where user_id=p_user_id) or exists(select 1 from public.platform_admins where user_id=p_user_id) then raise exception 'Identity already linked'; end if;
 if not exists(select 1 from auth.users where id=p_user_id) or length(trim(p_name)) not between 2 and 150 or length(trim(p_full_name)) not between 2 and 150 or p_status not in ('pending','active','blocked') or (p_plan is not null and p_plan not in ('monthly','quarterly','annual')) then raise exception 'Invalid company'; end if;
 insert into public.organizations(name,status,phone,document_number,office_address) values(trim(p_name),p_status,p_phone,p_document_number,p_office_address) returning id into org_id;
 insert into public.organization_members(organization_id,user_id) values(org_id,p_user_id);
 insert into public.profiles(id,full_name) values(p_user_id,trim(p_full_name)) on conflict(id) do update set full_name=excluded.full_name;
 if p_plan is not null then insert into public.subscriptions(organization_id,plan,payment_status) values(org_id,p_plan,'awaiting_payment'); end if;
 insert into public.decpro_admin_activity(organization_id,actor_id,action) values(org_id,auth.uid(),'company_created');
 return org_id;
end $$;

revoke all on function public.decpro_admin_companies(integer,text,text,text,text,date,date,text),public.decpro_admin_people(text,integer,text,text),public.decpro_admin_metrics(date,date),public.decpro_admin_company_detail(uuid,integer),public.decpro_admin_create_company(uuid,text,text,text,text,text,text,text),public.decpro_admin_payment_history(integer),public.decpro_admin_invite_available(text) from public,anon;
grant execute on function public.decpro_admin_companies(integer,text,text,text,text,date,date,text),public.decpro_admin_people(text,integer,text,text),public.decpro_admin_metrics(date,date),public.decpro_admin_company_detail(uuid,integer),public.decpro_admin_create_company(uuid,text,text,text,text,text,text,text),public.decpro_admin_payment_history(integer),public.decpro_admin_invite_available(text) to authenticated;
create index if not exists decpro_admin_subscriptions_payment on public.subscriptions(payment_status,approved_at,organization_id);
create index if not exists decpro_admin_org_created on public.organizations(created_at desc,id);
create index if not exists decpro_admin_members_org_user on public.organization_members(organization_id,user_id);
commit;
