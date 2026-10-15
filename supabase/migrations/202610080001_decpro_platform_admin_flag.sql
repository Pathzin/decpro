-- The deployed platform_admins table has membership rows but no is_admin column.
-- Existing membership grants administrator status; retain that meaning while
-- providing the explicit revocation flag required by the security guards.
-- Do not change existing flags, memberships, RLS, policies or grants.
begin;
alter table public.platform_admins
 add column if not exists is_admin boolean not null default true;
do $$
begin
 if not exists (
  select 1 from pg_attribute
  where attrelid='public.platform_admins'::regclass
   and attname='is_admin' and not attisdropped
   and atttypid='boolean'::regtype
 ) then
  raise exception 'platform_admins.is_admin must be boolean';
 end if;
end $$;
notify pgrst, 'reload schema';
commit;
