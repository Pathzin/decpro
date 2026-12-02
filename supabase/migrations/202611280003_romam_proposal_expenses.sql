begin;
-- Accepted published proposals commit the personal budget without creating a contract.
create function public.decpro_client_expenses() returns table(id uuid,title text,total numeric,status text,source_kind text,company_name text,paid numeric,reported numeric,next_due date,contract_date timestamptz,deposit_amount numeric,final_due_date date)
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
 and not exists(select 1 from public.client_contracts c where c.quote_id=q.id and c.client_id=auth.uid() and c.status in ('confirmed','completed','breached','cancelled'));
end $$;

create function public.decpro_client_expenses_page(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 with expenses as(select * from public.decpro_client_expenses()),page as(select * from expenses order by contract_date desc,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12)
 select jsonb_build_object('total',(select count(*) from expenses),'rows',coalesce((select jsonb_agg(to_jsonb(page) order by contract_date desc,id) from page),'[]'::jsonb)) into result;return result;
end $$;

create or replace function public.decpro_client_summary() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client required' using errcode='42501';end if;
 with expenses as(select * from public.decpro_client_expenses() where status in ('accepted','confirmed','completed','breached')),amounts as(select coalesce(sum(total),0) as committed,coalesce(sum(paid),0) as paid from expenses)
 select jsonb_build_object('budget',cp.budget,'contracted',amounts.committed,'paid',amounts.paid,'due',amounts.committed-amounts.paid,'remaining',cp.budget-amounts.committed) into result from public.client_profiles cp cross join amounts where cp.user_id=auth.uid();return result;
end $$;

revoke all on function public.decpro_client_expenses() from public,anon,authenticated,service_role;
revoke all on function public.decpro_client_expenses_page(integer) from public,anon,authenticated,service_role;
grant execute on function public.decpro_client_expenses(),public.decpro_client_expenses_page(integer) to authenticated;

-- Only future follow-ups change; historical assignments and task text remain intact.
do $$ declare definition text;begin
 select pg_get_functiondef('public.decpro_planning_action_automation()'::regprocedure) into definition;
 execute replace(definition,'Gerar contrato da proposta aceita','Acompanhar proposta aceita');
end $$;
notify pgrst,'reload schema';
commit;
