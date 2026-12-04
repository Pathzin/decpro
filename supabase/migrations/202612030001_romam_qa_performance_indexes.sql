-- QA 2026-12-02 (desempenho): supporting indexes only. No function, policy or
-- data change. Plain create index (no CONCURRENTLY) because migrations run in
-- a transaction; the tables are small today.
begin;

-- Client planning dashboard filters tasks by event_id without organization_id.
create index if not exists event_tasks_event_status_due on public.event_tasks (event_id, status, due_date, id);

-- decpro_message_inbox_state 'latest' filters these 5 kinds; support_notice_events
-- covers only 3, so the planner cannot use it. Drop the old one in a later
-- migration once pg_stat_user_indexes shows it unused.
create index if not exists planning_reminders_inbox_latest on public.planning_reminders (recipient_user_id, created_at desc, id desc)
  where source_kind in ('message','proposal_received','proposal_accepted','event_site_support','contract_signature');

-- Foreign keys read by provider-side lookups and cascades.
create index if not exists conversations_peer_provider on public.conversations (peer_provider_id) where peer_provider_id is not null;
create index if not exists commercial_leads_provider on public.commercial_leads (provider_id) where provider_id is not null;
create index if not exists commercial_leads_conversation on public.commercial_leads (conversation_id) where conversation_id is not null;
create index if not exists messages_sender_provider on public.messages (sender_provider_id) where sender_provider_id is not null;
create index if not exists quotes_provider on public.quotes (provider_id) where provider_id is not null;
create index if not exists planning_reminders_org_event on public.planning_reminders (organization_id, event_id) where event_id is not null;
create index if not exists planning_reminders_org_task on public.planning_reminders (organization_id, task_id) where task_id is not null;

-- Catalog tables had no statistics (n_live_tup = 0, never analyzed).
analyze public.provider_categories, public.events;

commit;
