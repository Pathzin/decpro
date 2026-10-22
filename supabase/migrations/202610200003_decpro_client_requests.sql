-- LOCAL ONLY. Review/apply manually AFTER 202610200002. Existing requests,
-- conversations, leads, published proposals, contracts and RLS are reused.
begin;
create index decpro_client_requests_page on public.supplier_requests(client_user_id,created_at desc,id) where client_user_id is not null;
create function public.decpro_client_requests_page(p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client access required' using errcode='42501';end if;
 with mine as materialized(
  select r.id,r.created_at,r.provider_id,r.organization_id,r.lead_id,r.message as service,l.read_at,
   p.company_name as company,p.city,p.state,
   case when public.decpro_conversation_member(l.conversation_id) then l.conversation_id end as conversation_id
  from public.supplier_requests r join public.provider_profiles p on p.id=r.provider_id
  join public.commercial_leads l on l.id=r.lead_id and l.organization_id=r.organization_id
  where r.client_user_id=auth.uid()
 ),page as(select * from mine order by created_at desc,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12),rows as(
  select m.id,m.created_at,m.provider_id,m.service,m.company,m.city,m.state,m.conversation_id,
   case when latest.id is not null then 'proposal' when m.read_at is not null then 'read' else 'sent' end as status,
   latest.id as proposal_id,case when latest.id is not null then public.decpro_proposal_status(latest.proposal_state,latest.expires_on) end as proposal_state,
   contract.id as contract_id
  from page m left join lateral(
   select q.id,q.proposal_state,q.expires_on from public.quotes q
   where q.lead_id=m.lead_id and q.organization_id=m.organization_id and q.recipient_user_id=auth.uid() and q.is_commercial
    and exists(select 1 from public.quote_versions v where v.quote_id=q.id)
   order by q.updated_at desc,q.id limit 1
  ) latest on true
  left join public.client_contracts contract on contract.quote_id=latest.id and contract.client_id=auth.uid()
 ) select jsonb_build_object('total',(select count(*) from mine),'rows',coalesce((select jsonb_agg(rows order by created_at desc,id) from rows),'[]')) into result;
 return result;
end $$;
revoke all on function public.decpro_client_requests_page(integer) from public,anon,authenticated,service_role;
grant execute on function public.decpro_client_requests_page(integer) to authenticated;
notify pgrst,'reload schema';
commit;
