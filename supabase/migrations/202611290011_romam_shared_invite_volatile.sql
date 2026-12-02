-- decpro_public_share_event records a rate-limit attempt (an INSERT), so it
-- cannot be STABLE: PostgREST runs STABLE functions in a read-only transaction.
begin;
alter function public.decpro_public_share_event(text) volatile;
notify pgrst,'reload schema';
commit;
