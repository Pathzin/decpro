-- /cliente/gastos counted an accepted proposal and the contract later signed for
-- it twice when the contract did not carry quote_id (portal contracts never do,
-- and quote_id is immutable on a contract document). Link the two in a private
-- table instead, without touching or deleting either record, and count the pair
-- once: the contract wins, as it already does when quote_id is set, while it is in
-- force and undisputed. Known limit: a proposal tied to an event is not linked to a
-- contract without one (portal and client-registered contracts carry no event).
begin;

create table if not exists decpro_private.contract_quote_links(
 contract_id uuid primary key references public.client_contracts(id),
 quote_id uuid not null references public.quotes(id),
 linked_at timestamptz not null default now());
create index if not exists contract_quote_links_quote on decpro_private.contract_quote_links(quote_id);
comment on table decpro_private.contract_quote_links is 'Accepted proposal that a contract in force without quote_id fulfils: same client, provider and event. Spending counts the pair once while the contract stays in force and undisputed.';
revoke all on decpro_private.contract_quote_links from public,anon,authenticated,service_role;

-- A contract in force that may stand for an accepted proposal: same client,
-- provider (or the provider's organization when the proposal has none) and event,
-- without quote_id and not yet linked. One organization has one provider profile.
create or replace function decpro_private.contract_quote_candidate(p_contract uuid,p_quote uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.client_contracts k join public.provider_profiles p on p.id=k.provider_id
  join public.quotes q on q.id=p_quote
  where k.id=p_contract and k.quote_id is null and k.status in ('confirmed','completed','breached') and k.disputed_at is null
   and q.proposal_state='accepted' and q.recipient_user_id=k.client_id and q.event_id is not distinct from k.event_id
   and (q.provider_id=k.provider_id or (q.provider_id is null and q.organization_id=p.organization_id))
   and not exists(select 1 from decpro_private.contract_quote_links l where l.contract_id=k.id)
   and not exists(select 1 from public.client_contracts x where x.quote_id=q.id)
   -- A link whose contract was cancelled or disputed no longer holds the proposal.
   and not exists(select 1 from decpro_private.contract_quote_links l join public.client_contracts x on x.id=l.contract_id
    where l.quote_id=q.id and x.status in ('confirmed','completed','breached') and x.disputed_at is null));
$$;

-- Links only one-to-one matches: a single candidate proposal for the contract and
-- a single candidate contract for that proposal. Anything ambiguous stays unlinked.
create or replace function decpro_private.link_contract_quote(p_contract uuid) returns void
language plpgsql security definer set search_path='' as $$ declare k public.client_contracts;quote uuid;begin
 select * into k from public.client_contracts where id=p_contract;
 if k.id is null or k.client_id is null then return;end if;
 select min(q.id::text)::uuid into quote from public.quotes q
 where q.recipient_user_id=k.client_id and decpro_private.contract_quote_candidate(k.id,q.id) having count(*)=1;
 if quote is null then return;end if;
 if (select count(*) from public.client_contracts c where c.client_id=k.client_id and decpro_private.contract_quote_candidate(c.id,quote))<>1 then return;end if;
 insert into decpro_private.contract_quote_links(contract_id,quote_id) values(k.id,quote) on conflict do nothing;
end $$;

create or replace function decpro_private.contract_quote_link_trigger() returns trigger language plpgsql security definer set search_path='' as $$ declare k uuid;begin
 if tg_table_name='client_contracts' then perform decpro_private.link_contract_quote(new.id);
 elsif new.proposal_state='accepted' then
  for k in select c.id from public.client_contracts c where c.client_id=new.recipient_user_id and c.quote_id is null order by c.id loop
   perform decpro_private.link_contract_quote(k);
  end loop;
 end if;
 return null;
end $$;
drop trigger if exists contract_quote_link on public.client_contracts;
create trigger contract_quote_link after insert or update of status,disputed_at on public.client_contracts for each row execute function decpro_private.contract_quote_link_trigger();
drop trigger if exists contract_quote_link on public.quotes;
create trigger contract_quote_link after update of proposal_state on public.quotes for each row execute function decpro_private.contract_quote_link_trigger();

-- Existing data: link every contract that has exactly one match.
select decpro_private.link_contract_quote(id) from public.client_contracts where quote_id is null order by created_at,id;

-- Same as 202611280003, plus the private link for contracts without quote_id.
create or replace function public.decpro_client_expenses() returns table(id uuid,title text,total numeric,status text,source_kind text,company_name text,paid numeric,reported numeric,next_due date,contract_date timestamptz,deposit_amount numeric,final_due_date date)
language plpgsql stable security definer set search_path='' as $$ begin
 if not public.decpro_is_client() then raise exception 'Client required' using errcode='42501';end if;
 return query
 select c.id,coalesce(c.title,c.description),c.total,c.status::text,c.source_kind::text,coalesce(o.name,p.company_name),
 (balance.data->>'paid')::numeric,(balance.data->>'reported')::numeric,(balance.data->>'next_due')::date,c.contract_date::timestamptz,c.deposit_amount,c.final_due_date
 from public.client_contracts c left join public.organizations o on o.id=c.organization_id left join public.provider_profiles p on p.id=c.provider_id
 cross join lateral (select public.decpro_contract_balance(c.id) as data) balance
 where c.client_id=auth.uid() and not(c.status='proposed' and exists(select 1 from public.quotes q where q.id=c.quote_id and q.recipient_user_id=auth.uid() and q.proposal_state='accepted'))
 union all
 select q.id,v.snapshot->>'title',v.total,'accepted','accepted_proposal',o.name,0::numeric,0::numeric,null::date,q.accepted_at,0::numeric,null::date
 from public.quotes q join public.quote_versions v on v.quote_id=q.id and v.version=q.accepted_version join public.organizations o on o.id=q.organization_id
 where q.recipient_user_id=auth.uid() and q.proposal_state='accepted'
 and not exists(select 1 from public.client_contracts c where c.quote_id=q.id and c.client_id=auth.uid() and c.status in ('confirmed','completed','breached','cancelled'))
 -- A linked contract stands for the proposal only while in force and undisputed.
 and not exists(select 1 from decpro_private.contract_quote_links l join public.client_contracts c on c.id=l.contract_id
  where l.quote_id=q.id and c.client_id=auth.uid() and c.status in ('confirmed','completed','breached') and c.disputed_at is null);
end $$;

revoke all on function decpro_private.contract_quote_candidate(uuid,uuid),decpro_private.link_contract_quote(uuid),decpro_private.contract_quote_link_trigger() from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
