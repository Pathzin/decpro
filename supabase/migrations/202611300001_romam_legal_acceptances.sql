begin;
-- Evidence that the account holder accepted the Terms and acknowledged the Privacy Policy
-- (contract performance, LGPD Art. 7, V; not consent). Append-only: rows are never edited.
-- No FK to auth.users: the proof outlives account erasure (Art. 16 / Art. 7, VI) and holds only a pseudonymous id.
create table public.legal_acceptances(
 id bigint generated always as identity primary key,
 user_id uuid not null,
 terms_version text not null check (terms_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
 privacy_version text not null check (privacy_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
 channel text not null check (channel in ('client_signup','provider_signup','reacceptance')),
 accepted_at timestamptz not null default now()
);
create index legal_acceptances_user on public.legal_acceptances(user_id,accepted_at desc);
alter table public.legal_acceptances enable row level security;
create policy legal_acceptances_own_read on public.legal_acceptances for select to authenticated using (user_id=(select auth.uid()));
revoke all on public.legal_acceptances from public,anon,authenticated;
grant select on public.legal_acceptances to authenticated;

create function decpro_private.prevent_legal_acceptance_mutation() returns trigger language plpgsql set search_path='' as $$
begin
 raise exception 'legal_acceptances is append-only (%)',tg_op using errcode='55000';
end $$;
create trigger legal_acceptances_no_update_delete before update or delete on public.legal_acceptances
 for each row execute function decpro_private.prevent_legal_acceptance_mutation();
create trigger legal_acceptances_no_truncate before truncate on public.legal_acceptances
 for each statement execute function decpro_private.prevent_legal_acceptance_mutation();

create function public.decpro_record_legal_acceptance(p_terms_version text,p_privacy_version text,p_channel text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 insert into public.legal_acceptances(user_id,terms_version,privacy_version,channel)
 values(auth.uid(),p_terms_version,p_privacy_version,p_channel);
end $$;
revoke all on function public.decpro_record_legal_acceptance(text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.decpro_record_legal_acceptance(text,text,text) to authenticated;
revoke all on function decpro_private.prevent_legal_acceptance_mutation() from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
