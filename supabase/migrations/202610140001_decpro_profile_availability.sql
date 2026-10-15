-- Public profile UI: allow a third declared availability state.
-- Manual application after 202610130002. Date capacity/booking guards unchanged.
begin;
-- Discover the single-column check by its dependency, not its historical name.
-- Refuse an unexpected compound check rather than silently weakening it.
do $$ declare c record;availability_column smallint;begin
 select attnum into strict availability_column from pg_attribute
 where attrelid='public.provider_profiles'::regclass and attname='availability' and not attisdropped;
 for c in select conname,conkey from pg_constraint
 where conrelid='public.provider_profiles'::regclass and contype='c' and availability_column=any(conkey) loop
  if c.conkey<>array[availability_column] then raise exception 'Review compound availability constraint % before applying',c.conname;end if;
  execute format('alter table public.provider_profiles drop constraint %I',c.conname);
 end loop;
 alter table public.provider_profiles add constraint provider_profiles_availability_check
  check(availability in ('available','limited','unavailable'));
end $$;
notify pgrst,'reload schema';
commit;
