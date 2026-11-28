-- Rebrand DecPro -> Romam and move the admin console links.
--
-- The functions below emit user-visible text with the old brand
-- ("Cliente DecPro", lead source "DecPro", notification titles, demo profile
-- copy) and admin notification links under the retired /sitedoamor base.
-- Each one is recreated from its *effective* definition with only those
-- literals replaced, so signatures, SECURITY DEFINER, search_path, ownership
-- and grants stay exactly as they are (CREATE OR REPLACE keeps the ACL).
-- Technical identifiers (decpro_* names) are lowercase and are not touched.
do $$
declare r record; def text; fixed text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      and p.proname in ('decpro_commercial_lead_history', 'decpro_demo_providers', 'decpro_provider_reviews_page',
                        'decpro_real_public_profile', 'decpro_request_commercial_quote', 'decpro_send_site_support',
                        'decpro_workflow_notice')
  loop
    def := pg_get_functiondef(r.oid);
    -- The bare literal 'DecPro' is the lead-source option id, validated against
    -- event_intake_options; it must stay as is. Only display text changes.
    fixed := replace(def, '''DecPro''', chr(1));
    fixed := replace(replace(fixed, '/sitedoamor/', '/daniel/olimbo@@/decpro22/'), 'DecPro', 'Romam');
    fixed := replace(fixed, chr(1), '''DecPro''');
    if fixed <> def then execute fixed; end if;
  end loop;
end $$;

-- Existing system-generated data. Names typed by users are left untouched.
-- The intake option keeps its id 'DecPro' (lead sources and events.client_source
-- are validated against it); only the displayed label changes. The app maps
-- the stored source to 'Romam' when rendering.
update public.event_intake_options set label = 'Romam' where id = 'DecPro' and label = 'DecPro';
update public.commercial_activities set description = 'Novo lead recebido pelo Romam' where description = 'Novo lead recebido pelo DecPro';
update public.planning_reminders set link = '/daniel/olimbo@@/decpro22/' || substr(link, length('/sitedoamor/') + 1) where link like '/sitedoamor/%';
update public.planning_reminders set title = 'Romam respondeu sobre seu site' where title = 'DecPro respondeu sobre seu site';
