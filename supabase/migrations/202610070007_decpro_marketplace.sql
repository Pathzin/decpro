-- Additive marketplace and consumer portal. Existing tenant policies are untouched.
begin;
create table public.decpro_accounts(user_id uuid primary key references auth.users(id) on delete cascade,account_type text not null check(account_type in ('decorator','client','provider')),created_at timestamptz not null default now());
insert into public.decpro_accounts(user_id,account_type) select id,'decorator' from auth.users;
create table public.client_profiles(user_id uuid primary key references public.decpro_accounts(user_id) on delete cascade,full_name text not null check(length(full_name) between 2 and 150),phone text not null check(length(phone) between 10 and 30),city text not null check(length(city) between 2 and 100),state text not null check(state~'^[A-Z]{2}$'),budget numeric(14,2) not null check(budget between 0 and 999999999999.99),event_date date,event_type text,guests integer check(guests>=0),created_at timestamptz not null default now());
create table public.provider_categories(id text primary key check(id~'^[a-z_]{2,40}$'),name text not null unique);
insert into public.provider_categories values('decorator','Decoradoras'),('photographer','Fotógrafos'),('filmmaker','Filmmakers'),('florist','Floriculturas'),('venue','Lugares'),('ceremonial','Cerimonialistas'),('furniture_rental','Locação de móveis'),('sweets','Doces'),('other','Outros');
create table public.provider_profiles(id uuid primary key default gen_random_uuid(),organization_id uuid unique references public.organizations(id),owner_user_id uuid references auth.users(id),category_id text not null references public.provider_categories(id),professional_name text not null check(length(professional_name) between 2 and 150),company_name text not null check(length(company_name) between 2 and 150),description text not null default '' check(length(description)<=4000),experience_years integer check(experience_years between 0 and 100),phone text,whatsapp text,city text not null,state text not null check(state~'^[A-Z]{2}$'),opening_hours text,starting_price numeric(14,2) check(starting_price between 0 and 999999999999.99),availability text check(availability in ('available','unavailable')),event_types text[] not null default '{}',active boolean not null default false,avatar_path text,cover_path text,created_at timestamptz not null default now(),check(not active or organization_id is not null or owner_user_id is not null));
create table public.provider_service_areas(provider_id uuid not null references public.provider_profiles(id) on delete cascade,city text not null check(length(city) between 2 and 100),state text not null check(state~'^[A-Z]{2}$'),primary key(provider_id,city,state));
create table public.provider_portfolio(id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.provider_profiles(id) on delete cascade,image_path text not null,caption text check(length(caption)<=200),created_at timestamptz not null default now());
create table public.provider_partnerships(provider_id uuid not null references public.provider_profiles(id) on delete cascade,partner_id uuid not null references public.provider_profiles(id) on delete cascade,primary key(provider_id,partner_id),check(provider_id<>partner_id));
create table public.client_favorites(client_id uuid not null references public.client_profiles(user_id) on delete cascade,provider_id uuid not null references public.provider_profiles(id) on delete cascade,created_at timestamptz not null default now(),primary key(client_id,provider_id));
create table public.conversations(id uuid primary key default gen_random_uuid(),client_id uuid not null references public.client_profiles(user_id),provider_id uuid not null references public.provider_profiles(id),status text not null default 'open' check(status in ('open','closed')),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(client_id,provider_id));
create table public.messages(id uuid primary key default gen_random_uuid(),conversation_id uuid not null references public.conversations(id) on delete cascade,sender_user_id uuid not null references auth.users(id),content text not null check(length(trim(content)) between 1 and 4000),created_at timestamptz not null default clock_timestamp(),read_at timestamptz);
create table public.client_contracts(id uuid primary key default gen_random_uuid(),client_id uuid not null references public.client_profiles(user_id),provider_id uuid not null references public.provider_profiles(id),event_id uuid references public.events(id),description text not null check(length(description) between 2 and 500),total numeric(14,2) not null check(total>0 and total<=999999999999.99),deposit_type text not null check(deposit_type in ('percent','fixed')),deposit_value numeric(14,2) not null check(deposit_value>=0),deposit_amount numeric(14,2) not null check(deposit_amount between 0 and total),contract_date date not null default current_date,final_due_date date not null,status text not null default 'proposed' check(status in ('proposed','confirmed','cancelled')),created_at timestamptz not null default now());
create table public.contract_installments(id uuid primary key default gen_random_uuid(),contract_id uuid not null references public.client_contracts(id),amount numeric(14,2) not null check(amount>0),due_date date not null,created_at timestamptz not null default now());
create table public.contract_payments(id uuid primary key default gen_random_uuid(),contract_id uuid not null references public.client_contracts(id),amount numeric(14,2) not null check(amount>0),payment_date date not null,status text not null default 'reported' check(status in ('reported','confirmed','rejected')),reported_by uuid not null references auth.users(id),confirmed_by uuid references auth.users(id),confirmed_at timestamptz,created_at timestamptz not null default now());
create table public.contract_history(id uuid primary key default gen_random_uuid(),contract_id uuid not null references public.client_contracts(id),actor_id uuid references auth.users(id),action text not null,created_at timestamptz not null default now());

create function public.decpro_is_client() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.decpro_accounts where user_id=auth.uid() and account_type='client') $$;
create function public.decpro_manage_provider(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select not public.decpro_is_client() and exists(select 1 from public.provider_profiles p where p.id=p_id and ((p.organization_id is not null and exists(select 1 from public.organization_members m join public.organizations o on o.id=m.organization_id where m.organization_id=p.organization_id and m.user_id=auth.uid() and o.status='active')) or (p.organization_id is null and p.owner_user_id=auth.uid()))) $$;
create function public.decpro_visible_provider(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.provider_profiles p left join public.organizations o on o.id=p.organization_id where p.id=p_id and p.active and (p.organization_id is null or o.status='active')) $$;
create function public.decpro_conversation_member(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.conversations c where c.id=p_id and ((c.client_id=auth.uid() and public.decpro_is_client()) or public.decpro_manage_provider(c.provider_id))) $$;
create function public.decpro_contract_member(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.client_contracts c where c.id=p_id and ((c.client_id=auth.uid() and public.decpro_is_client()) or public.decpro_manage_provider(c.provider_id))) $$;
revoke all on function public.decpro_is_client(),public.decpro_manage_provider(uuid),public.decpro_visible_provider(uuid),public.decpro_conversation_member(uuid),public.decpro_contract_member(uuid) from public,anon;
grant execute on function public.decpro_is_client(),public.decpro_manage_provider(uuid),public.decpro_visible_provider(uuid),public.decpro_conversation_member(uuid),public.decpro_contract_member(uuid) to authenticated;

do $$ declare t text; begin foreach t in array array['decpro_accounts','client_profiles','provider_categories','provider_profiles','provider_service_areas','provider_portfolio','provider_partnerships','client_favorites','conversations','messages','client_contracts','contract_installments','contract_payments','contract_history'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);end loop;end $$;
create policy account_self on public.decpro_accounts for select to authenticated using(user_id=auth.uid());
create policy client_self on public.client_profiles for select to authenticated using(user_id=auth.uid());
create policy category_read on public.provider_categories for select to authenticated using(true);
create policy provider_read on public.provider_profiles for select to authenticated using(public.decpro_manage_provider(id) or (public.decpro_is_client() and public.decpro_visible_provider(id)));
create policy areas_read on public.provider_service_areas for select to authenticated using(public.decpro_manage_provider(provider_id) or (public.decpro_is_client() and public.decpro_visible_provider(provider_id)));
create policy portfolio_read on public.provider_portfolio for select to authenticated using(public.decpro_manage_provider(provider_id) or (public.decpro_is_client() and public.decpro_visible_provider(provider_id)));
create policy partnership_read on public.provider_partnerships for select to authenticated using(public.decpro_manage_provider(provider_id) or (public.decpro_is_client() and public.decpro_visible_provider(provider_id) and public.decpro_visible_provider(partner_id)));
create policy favorite_self on public.client_favorites for select to authenticated using(client_id=auth.uid() and public.decpro_is_client());
create policy conversation_private on public.conversations for select to authenticated using(public.decpro_conversation_member(id));
create policy message_private on public.messages for select to authenticated using(public.decpro_conversation_member(conversation_id));
create policy contract_private on public.client_contracts for select to authenticated using(public.decpro_contract_member(id));
create policy installment_private on public.contract_installments for select to authenticated using(public.decpro_contract_member(contract_id));
create policy payment_private on public.contract_payments for select to authenticated using(public.decpro_contract_member(contract_id));
create policy history_private on public.contract_history for select to authenticated using(public.decpro_contract_member(contract_id));

create function public.decpro_member_account() returns trigger language plpgsql security definer set search_path='' as $$ begin
 perform pg_advisory_xact_lock(hashtextextended(new.user_id::text||'account',0));
 if exists(select 1 from public.decpro_accounts where user_id=new.user_id and account_type<>'decorator') then raise exception 'Client or provider cannot join a SaaS organization' using errcode='42501';end if;
 insert into public.decpro_accounts(user_id,account_type) values(new.user_id,'decorator') on conflict(user_id) do nothing;return new;end $$;
revoke all on function public.decpro_member_account() from public,anon,authenticated;
create trigger decpro_member_account_guard before insert or update of user_id on public.organization_members for each row execute function public.decpro_member_account();

create function public.decpro_save_client(p_full_name text,p_phone text,p_city text,p_state text,p_budget numeric,p_event_date date default null,p_event_type text default null,p_guests integer default null) returns void language plpgsql security definer set search_path='' as $$ begin
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||'account',0));
 if auth.uid() is null or exists(select 1 from public.organization_members where user_id=auth.uid()) or exists(select 1 from public.platform_admins where user_id=auth.uid()) or exists(select 1 from public.provider_profiles where owner_user_id=auth.uid()) then raise exception 'Client identity required' using errcode='42501';end if;
 insert into public.decpro_accounts(user_id,account_type) values(auth.uid(),'client') on conflict(user_id) do update set account_type='client';
 insert into public.client_profiles(user_id,full_name,phone,city,state,budget,event_date,event_type,guests) values(auth.uid(),trim(p_full_name),trim(p_phone),trim(p_city),upper(p_state),round(p_budget,2),p_event_date,left(p_event_type,100),p_guests) on conflict(user_id) do update set full_name=excluded.full_name,phone=excluded.phone,city=excluded.city,state=excluded.state,budget=excluded.budget,event_date=excluded.event_date,event_type=excluded.event_type,guests=excluded.guests;
end $$;
create function public.decpro_register_client_account() returns void language plpgsql security definer set search_path='' as $$ begin
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||'account',0));
 if auth.uid() is null or exists(select 1 from public.organization_members where user_id=auth.uid()) or exists(select 1 from public.platform_admins where user_id=auth.uid()) or exists(select 1 from public.provider_profiles where owner_user_id=auth.uid()) then raise exception 'Client identity required' using errcode='42501';end if;
 insert into public.decpro_accounts(user_id,account_type) values(auth.uid(),'client') on conflict(user_id) do update set account_type='client';end $$;
create function public.decpro_client_summary() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 with contracts as(select id,total from public.client_contracts where client_id=auth.uid() and status='confirmed'),paid as(select coalesce(sum(p.amount),0) as amount from public.contract_payments p join contracts c on c.id=p.contract_id where p.status='confirmed')
 select jsonb_build_object('budget',cp.budget,'contracted',coalesce((select sum(total) from contracts),0),'paid',(select amount from paid),'due',coalesce((select sum(total) from contracts),0)-(select amount from paid),'remaining',cp.budget-coalesce((select sum(total) from contracts),0)) into result from public.client_profiles cp where cp.user_id=auth.uid();return result;end $$;

create function public.decpro_discover_providers(p_category text default '',p_city text default '',p_state text default '',p_search text default '',p_budget boolean default true,p_min numeric default null,p_max numeric default null,p_event_type text default '',p_available text default '',p_sort text default 'recommended',p_page integer default 1,p_favorites boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;remaining numeric;begin
 if not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 remaining=greatest(0,(public.decpro_client_summary()->>'remaining')::numeric);
 with filtered as(select p.id,p.professional_name,p.company_name,p.category_id,cat.name as category_name,p.description,p.city,p.state,p.starting_price,p.availability,p.avatar_path,p.cover_path,p.created_at from public.provider_profiles p join public.provider_categories cat on cat.id=p.category_id where public.decpro_visible_provider(p.id)
 and (p_category='' or p.category_id=p_category) and (p_search='' or concat_ws(' ',p.professional_name,p.company_name) ilike '%'||left(p_search,100)||'%')
 and ((p_city='' and p_state='') or exists(select 1 from public.provider_service_areas a where a.provider_id=p.id and (p_city='' or lower(a.city)=lower(trim(p_city))) and (p_state='' or a.state=upper(p_state))))
 and (not p_budget or p.starting_price is null or p.starting_price<=remaining) and (p_min is null or p.starting_price>=p_min) and (p_max is null or p.starting_price<=p_max)
 and (p_event_type='' or exists(select 1 from unnest(p.event_types) kind where lower(kind)=lower(trim(p_event_type)))) and (p_available='' or p.availability=p_available)
 and (not p_favorites or exists(select 1 from public.client_favorites f where f.client_id=auth.uid() and f.provider_id=p.id))),
 page as(select * from filtered order by case when p_sort='recommended' and availability='available' then 0 else 1 end,case when p_sort in ('price','recommended') then starting_price end asc nulls last,case when p_sort='newest' then created_at end desc,professional_name,id limit 12 offset (greatest(1,least(p_page,100000))-1)*12)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]'::jsonb)) into result;return result;end $$;
create function public.decpro_toggle_favorite(p_provider uuid) returns boolean language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_is_client() or not public.decpro_visible_provider(p_provider) then raise exception 'Unavailable provider' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_provider::text,0));
 if exists(select 1 from public.client_favorites where client_id=auth.uid() and provider_id=p_provider) then delete from public.client_favorites where client_id=auth.uid() and provider_id=p_provider;return false;end if;
 insert into public.client_favorites(client_id,provider_id) values(auth.uid(),p_provider);return true;end $$;
create function public.decpro_start_conversation(p_provider uuid) returns uuid language plpgsql security definer set search_path='' as $$ declare cid uuid;begin
 if not public.decpro_is_client() or not public.decpro_visible_provider(p_provider) then raise exception 'Unavailable provider' using errcode='42501';end if;
 insert into public.conversations(client_id,provider_id) values(auth.uid(),p_provider) on conflict(client_id,provider_id) do update set status='open' returning id into cid;return cid;end $$;
create function public.decpro_send_message(p_conversation uuid,p_content text) returns uuid language plpgsql security definer set search_path='' as $$ declare mid uuid;begin
 if not public.decpro_conversation_member(p_conversation) then raise exception 'Conversation access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||'message',0));
 if (select count(*) from public.messages where sender_user_id=auth.uid() and created_at>clock_timestamp()-interval '1 minute')>=60 then raise exception 'Message rate exceeded';end if;
 insert into public.messages(conversation_id,sender_user_id,content) values(p_conversation,auth.uid(),trim(p_content)) returning id into mid;update public.conversations set updated_at=now() where id=p_conversation;return mid;end $$;
create function public.decpro_read_messages(p_conversation uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_conversation_member(p_conversation) then raise exception 'Conversation access denied' using errcode='42501';end if;
 update public.messages set read_at=coalesce(read_at,now()) where conversation_id=p_conversation and sender_user_id<>auth.uid() and read_at is null;end $$;
create function public.decpro_conversation_list(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 with filtered as(select c.id,c.client_id,c.provider_id,c.updated_at,p.company_name,cp.full_name from public.conversations c join public.provider_profiles p on p.id=c.provider_id join public.client_profiles cp on cp.user_id=c.client_id where public.decpro_conversation_member(c.id)),page as(select * from filtered order by updated_at desc,id limit 20 offset (greatest(1,least(p_page,100000))-1)*20),enriched as(select page.*,(select content from public.messages m where m.conversation_id=page.id order by created_at desc,id desc limit 1) as last_message,(select count(*) from public.messages m where m.conversation_id=page.id and m.sender_user_id<>auth.uid() and m.read_at is null) as unread from page)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(enriched order by updated_at desc,id) from enriched),'[]'::jsonb)) into result;return result;end $$;

create function public.decpro_create_contract(p_conversation uuid,p_description text,p_total numeric,p_deposit_type text,p_deposit_value numeric,p_due date,p_event uuid default null,p_days_before integer default null) returns uuid language plpgsql security definer set search_path='' as $$ declare c public.conversations;deposit numeric;cid uuid;begin
 select * into c from public.conversations where id=p_conversation;
 if c.id is null or not public.decpro_manage_provider(c.provider_id) then raise exception 'Provider access denied' using errcode='42501';end if;
 if p_event is not null and not exists(select 1 from public.events e join public.provider_profiles p on p.organization_id=e.organization_id where e.id=p_event and p.id=c.provider_id) then raise exception 'Foreign event';end if;
 if p_due is null and p_days_before between 0 and 365 then select event_date-p_days_before into p_due from public.client_profiles where user_id=c.client_id;end if;
 if p_deposit_type='percent' then if p_deposit_value>100 then raise exception 'Invalid deposit';end if;deposit=round(p_total*p_deposit_value/100,2);elsif p_deposit_type='fixed' then deposit=round(p_deposit_value,2);else raise exception 'Invalid deposit';end if;
 insert into public.client_contracts(client_id,provider_id,event_id,description,total,deposit_type,deposit_value,deposit_amount,final_due_date) values(c.client_id,c.provider_id,p_event,p_description,round(p_total,2),p_deposit_type,p_deposit_value,deposit,p_due) returning id into cid;
 insert into public.contract_history(contract_id,actor_id,action) values(cid,auth.uid(),'proposed');return cid;end $$;
create function public.decpro_accept_contract(p_contract uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 update public.client_contracts set status='confirmed' where id=p_contract and client_id=auth.uid() and status='proposed';if not found then raise exception 'Invalid proposal';end if;
 insert into public.contract_history(contract_id,actor_id,action) values(p_contract,auth.uid(),'accepted');end $$;
create function public.decpro_report_payment(p_contract uuid,p_amount numeric,p_date date) returns uuid language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;pid uuid;balance numeric;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if c.client_id is distinct from auth.uid() or not public.decpro_is_client() or c.status<>'confirmed' then raise exception 'Contract access denied' using errcode='42501';end if;
 select c.total-coalesce(sum(amount),0) into balance from public.contract_payments where contract_id=c.id and status in ('reported','confirmed');if p_date>current_date or p_amount<=0 or round(p_amount,2)>balance then raise exception 'Invalid payment amount';end if;
 insert into public.contract_payments(contract_id,amount,payment_date,reported_by) values(c.id,round(p_amount,2),p_date,auth.uid()) returning id into pid;insert into public.contract_history(contract_id,actor_id,action) values(c.id,auth.uid(),'payment_reported');return pid;end $$;
create function public.decpro_confirm_contract_payment(p_payment uuid,p_confirm boolean default true) returns void language plpgsql security definer set search_path='' as $$ declare p public.contract_payments;c public.client_contracts;balance numeric;begin
 select * into p from public.contract_payments where id=p_payment;
 select * into c from public.client_contracts where id=p.contract_id for update;
 select * into p from public.contract_payments where id=p_payment for update;
 if c.id is null or not public.decpro_manage_provider(c.provider_id) or p.status<>'reported' or c.status<>'confirmed' then raise exception 'Provider confirmation required' using errcode='42501';end if;
 select c.total-coalesce(sum(amount),0) into balance from public.contract_payments where contract_id=c.id and status='confirmed';if p_confirm and p.amount>balance then raise exception 'Payment exceeds balance';end if;
 update public.contract_payments set status=case when p_confirm then 'confirmed' else 'rejected' end,confirmed_by=auth.uid(),confirmed_at=now() where id=p.id;
 insert into public.contract_history(contract_id,actor_id,action) values(c.id,auth.uid(),case when p_confirm then 'payment_confirmed' else 'payment_rejected' end);end $$;
create function public.decpro_add_installment(p_contract uuid,p_amount numeric,p_due date) returns uuid language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;pid uuid;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if c.id is null or not public.decpro_manage_provider(c.provider_id) or c.status='cancelled' then raise exception 'Provider access denied' using errcode='42501';end if;
 if p_due>c.final_due_date or p_amount<=0 or (select coalesce(sum(amount),0) from public.contract_installments where contract_id=c.id)+p_amount>c.total then raise exception 'Invalid installment';end if;
 insert into public.contract_installments(contract_id,amount,due_date) values(c.id,round(p_amount,2),p_due) returning id into pid;return pid;end $$;
-- Payments amortize the oldest scheduled amounts first. Keep overdue amounts
-- visible, and use the final date for any balance not covered by installments.
create function public.decpro_next_contract_due(p_contract uuid) returns date language plpgsql stable security definer set search_path='' as $$ declare c public.client_contracts;paid numeric;due date;begin
 if not public.decpro_contract_member(p_contract) then raise exception 'Contract access denied' using errcode='42501';end if;
 select * into c from public.client_contracts where id=p_contract;
 if c.status<>'confirmed' then return null;end if;
 select coalesce(sum(amount),0) into paid from public.contract_payments where contract_id=p_contract and status='confirmed';
 if paid>=c.total then return null;end if;
 select min(s.due_date) into due from (select due_date,sum(amount) over(order by due_date,id) as cumulative from public.contract_installments where contract_id=p_contract) s where s.cumulative>paid;
 return coalesce(due,c.final_due_date);end $$;
create function public.decpro_upcoming_client_payments() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client required' using errcode='42501';end if;
 with due as(select id,description,public.decpro_next_contract_due(id) as next_due from public.client_contracts where client_id=auth.uid() and status='confirmed'),page as(select * from due where next_due is not null order by next_due,id limit 3)
 select coalesce(jsonb_agg(page),'[]'::jsonb) into result from page;return result;end $$;
create function public.decpro_contract_page(p_page integer default 1,p_conversation uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 with filtered as(select c.id,c.client_id,c.provider_id,c.description,c.total,c.deposit_amount,c.final_due_date,c.contract_date,c.status,p.company_name,cp.full_name from public.client_contracts c join public.provider_profiles p on p.id=c.provider_id join public.client_profiles cp on cp.user_id=c.client_id where public.decpro_contract_member(c.id) and (p_conversation is null or exists(select 1 from public.conversations v where v.id=p_conversation and v.client_id=c.client_id and v.provider_id=c.provider_id))),page as(select * from filtered order by contract_date desc,id limit 12 offset (greatest(1,least(p_page,100000))-1)*12),enriched as(select page.*,coalesce((select sum(amount) from public.contract_payments where contract_id=page.id and status='confirmed'),0) as paid,(select coalesce(sum(amount),0) from public.contract_payments where contract_id=page.id and status='reported') as reported,public.decpro_next_contract_due(page.id) as next_due from page)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(enriched order by contract_date desc,id) from enriched),'[]'::jsonb)) into result;return result;end $$;

create index decpro_provider_region on public.provider_service_areas(lower(city),state,provider_id);
create index decpro_provider_category on public.provider_profiles(category_id,active,starting_price,id);
create index decpro_messages_cursor on public.messages(conversation_id,created_at desc,id desc);
create index decpro_messages_unread on public.messages(conversation_id,sender_user_id) where read_at is null;
create index decpro_messages_rate on public.messages(sender_user_id,created_at desc);
create index decpro_conversation_client on public.conversations(client_id,updated_at desc,id);
create index decpro_conversation_provider on public.conversations(provider_id,updated_at desc,id);
create index decpro_contract_client on public.client_contracts(client_id,contract_date desc,id);
create index decpro_contract_provider on public.client_contracts(provider_id,contract_date desc,id);
create index decpro_contract_payments on public.contract_payments(contract_id,status,created_at desc,id);
create index decpro_contract_installments on public.contract_installments(contract_id,due_date,id);
create index decpro_portfolio_page on public.provider_portfolio(provider_id,created_at desc,id);
create index decpro_contract_history on public.contract_history(contract_id,created_at desc,id);

create function public.decpro_conversation_detail(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_conversation_member(p_id) then raise exception 'Conversation access denied' using errcode='42501';end if;
 select jsonb_build_object('id',c.id,'company_name',p.company_name,'full_name',cp.full_name) into result from public.conversations c join public.provider_profiles p on p.id=c.provider_id join public.client_profiles cp on cp.user_id=c.client_id where c.id=p_id;return result;end $$;
create function public.decpro_contract_info(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_contract_member(p_id) then raise exception 'Contract access denied' using errcode='42501';end if;
 select to_jsonb(c)||jsonb_build_object('company_name',p.company_name,'full_name',cp.full_name) into result from public.client_contracts c join public.provider_profiles p on p.id=c.provider_id join public.client_profiles cp on cp.user_id=c.client_id where c.id=p_id;return result;end $$;
create function public.decpro_contract_balance(p_contract uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_contract_member(p_contract) then raise exception 'Contract access denied' using errcode='42501';end if;
 select jsonb_build_object('paid',coalesce(sum(amount) filter(where status='confirmed'),0),'reported',coalesce(sum(amount) filter(where status='reported'),0),'next_due',public.decpro_next_contract_due(p_contract)) into result from public.contract_payments where contract_id=p_contract;return result;end $$;

-- All mutation RPCs own their validation. No client table-write grants.
do $$ declare f record;begin for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_register_client_account','decpro_save_client','decpro_client_summary','decpro_discover_providers','decpro_toggle_favorite','decpro_start_conversation','decpro_send_message','decpro_read_messages','decpro_conversation_list','decpro_conversation_detail','decpro_create_contract','decpro_accept_contract','decpro_report_payment','decpro_confirm_contract_payment','decpro_add_installment','decpro_contract_page','decpro_contract_info','decpro_contract_balance','decpro_next_contract_due','decpro_upcoming_client_payments') loop execute format('revoke all on function %s from public,anon',f.signature);execute format('grant execute on function %s to authenticated',f.signature);end loop;end $$;
-- Supabase Realtime enforces SELECT RLS for message events. Local PostgreSQL tests
-- may not have the managed publication, so only extend it when it exists.
do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') then alter publication supabase_realtime add table public.messages;end if;end $$;
commit;
