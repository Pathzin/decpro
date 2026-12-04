// Removes ONLY @qa.test accounts, their organizations and every row/file that points at them, in the TEST project.
// Rows are found by following foreign keys from the QA seeds; append-only guards are bypassed inside one transaction.
// Usage: node scripts/qa/reset.mjs
import { qaEnv, serviceClient, qaUsers, sql, lit } from './lib.mjs';
import { PROVIDERS } from './fixtures.mjs';

const env = qaEnv(), admin = serviceClient(env);
const users = await qaUsers(admin);
// Company names are keyed by text ('organization:<id>'), not by FK: free QA fixture names whose owner no longer exists.
const NAMES = `delete from decpro_private.company_names n where n.name_key in (${PROVIDERS.map(p => `public.decpro_company_key(${lit(p.company)})`).join(',')})
 and not exists(select 1 from public.organizations o where n.entity='organization:'||o.id) and not exists(select 1 from public.provider_profiles p where n.entity='provider:'||p.id)`;
if (!users.length) { sql(env, NAMES); console.log('Nenhum usuário @qa.test. Nada a apagar.'); process.exit(0); }
const ids = users.map(user => lit(user.id)).join(',');

// Actor columns (approved_by, reviewed_by...) are not followed: a QA admin action on real data makes deleteUser fail loudly instead of deleting it.
// Organizations qualify only when every member is a QA account; the shared personal organization never does.
const SEEDS = `
 insert into doomed select 'auth.users'::regclass, id from auth.users where id in (${ids});
 insert into doomed select 'public.organizations'::regclass, o.id from public.organizations o
  where exists(select 1 from public.organization_members m where m.organization_id=o.id)
   and not exists(select 1 from public.organization_members m where m.organization_id=o.id and m.user_id not in (${ids}))
   and o.id<>public.decpro_personal_organization() on conflict do nothing;
 insert into doomed select 'public.clients'::regclass, id from public.clients where linked_user_id in (${ids}) on conflict do nothing;
 insert into doomed select 'public.conversations'::regclass, id from public.conversations where client_id in (${ids}) on conflict do nothing;`;

const CLOSURE = `
do $$ declare fk record; added bigint; total bigint; cols text; refcols text; begin
 loop
  total := 0;
  for fk in select c.conrelid::regclass as conrelid, c.confrelid::regclass as confrelid, c.conkey, c.confkey from pg_constraint c join pg_class t on t.oid=c.conrelid
   where c.contype='f' and t.relnamespace in ('public'::regnamespace,'decpro_private'::regnamespace)
    and c.confrelid in (select distinct rel from doomed)
    and (c.confrelid<>'auth.users'::regclass or exists(select 1 from pg_attribute a where a.attrelid=c.conrelid and a.attnum=c.conkey[1] and a.attname in ('user_id','owner_user_id','client_id','sender_user_id','recipient_user_id','signer_user_id','member_id','submitted_by','reporter_id','linked_user_id')))
    and exists(select 1 from pg_attribute a where a.attrelid=c.conrelid and a.attname='id' and a.atttypid='uuid'::regtype)
  loop
   select string_agg(format('t.%I',attname),',' order by k.i) into cols from unnest(fk.conkey) with ordinality k(n,i) join pg_attribute a on a.attrelid=fk.conrelid and a.attnum=k.n;
   select string_agg(format('r.%I',attname),',' order by k.i) into refcols from unnest(fk.confkey) with ordinality k(n,i) join pg_attribute a on a.attrelid=fk.confrelid and a.attnum=k.n;
   execute format('insert into doomed select %L::regclass, t.id from %s t where (%s) in (select %s from %s r where r.id in (select id from doomed where rel=%L::regclass)) on conflict do nothing', fk.conrelid, fk.conrelid, cols, refcols, fk.confrelid, fk.confrelid);
   get diagnostics added = row_count; total := total + added;
  end loop;
  exit when total = 0;
 end loop;
end $$;`;

const DELETE = `
do $$ declare r record; fk record; cols text; refcols text; begin
 set local session_replication_role = replica;
 -- Leaf tables without an id column (memberships, receipts, attempts): delete by their foreign key.
 for fk in select c.conrelid::regclass as conrelid, c.confrelid::regclass as confrelid, c.conkey, c.confkey from pg_constraint c join pg_class t on t.oid=c.conrelid
  where c.contype='f' and t.relnamespace in ('public'::regnamespace,'decpro_private'::regnamespace) and c.confrelid in (select distinct rel from doomed)
   and (c.confrelid<>'auth.users'::regclass or exists(select 1 from pg_attribute a where a.attrelid=c.conrelid and a.attnum=c.conkey[1] and a.attname in ('user_id','owner_user_id','client_id','sender_user_id','recipient_user_id','signer_user_id','member_id','submitted_by','reporter_id','linked_user_id')))
   and not exists(select 1 from pg_attribute a where a.attrelid=c.conrelid and a.attname='id' and a.atttypid='uuid'::regtype)
 loop
  select string_agg(format('%I',attname),',' order by k.i) into cols from unnest(fk.conkey) with ordinality k(n,i) join pg_attribute a on a.attrelid=fk.conrelid and a.attnum=k.n;
  select string_agg(format('r.%I',attname),',' order by k.i) into refcols from unnest(fk.confkey) with ordinality k(n,i) join pg_attribute a on a.attrelid=fk.confrelid and a.attnum=k.n;
  execute format('delete from %s where (%s) in (select %s from %s r where r.id in (select id from doomed where rel=%L::regclass))', fk.conrelid, cols, refcols, fk.confrelid, fk.confrelid);
 end loop;
 delete from decpro_private.company_names where entity in (select 'organization:'||id from doomed where rel='public.organizations'::regclass union all select 'provider:'||id from doomed where rel='public.provider_profiles'::regclass);
 for r in select distinct rel from doomed where rel<>'auth.users'::regclass loop
  execute format('delete from %s where id in (select id from doomed where rel=%L::regclass)', r.rel, r.rel);
 end loop;
 -- Rows tied to QA users without a foreign key (pseudonymous evidence, private counters).
 for r in select c.table_schema, c.table_name, c.column_name from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
  where c.table_schema in ('public','decpro_private') and t.table_type='BASE TABLE' and c.data_type='uuid' and c.column_name ~ '(^|_)user_id$'
 loop
  execute format('delete from %I.%I where %I in (select id from doomed where rel=''auth.users''::regclass)', r.table_schema, r.table_name, r.column_name);
 end loop;
end $$;`;

const prep = `create temp table doomed(rel regclass, id uuid, primary key(rel,id)); ${SEEDS} ${CLOSURE}`;
// Files first: provider images live under <provider id>/, planning and site files under <organization id>/.
const files = JSON.parse(sql(env, `${prep} select coalesce(jsonb_agg(jsonb_build_object('bucket',o.bucket_id,'name',o.name)),'[]'::jsonb) from storage.objects o
 where o.bucket_id like 'decpro-%' and (split_part(o.name,'/',1) in (select id::text from doomed where rel in ('public.provider_profiles'::regclass,'public.organizations'::regclass,'public.events'::regclass,'public.event_sites'::regclass)) or o.owner in (${users.map(u => lit(u.id)).join(',')}))`).split('\n').pop() || '[]');
const byBucket = Object.groupBy(files, file => file.bucket);
for (const [bucket, list] of Object.entries(byBucket)) for (let i = 0; i < list.length; i += 100) {
  const { error } = await admin.storage.from(bucket).remove(list.slice(i, i + 100).map(file => file.name));
  if (error) throw new Error(`storage ${bucket}: ${error.message}`);
}

const counts = sql(env, `begin; ${prep} select jsonb_agg(x) from (select rel::text, count(*) n from doomed group by rel order by 1) x; ${DELETE} commit;`);
console.log(`Arquivos removidos: ${files.length}`);
const summary = JSON.parse(counts.split('\n').find(line => line.startsWith('[')) || '[]');
console.log(`Registros apagados: ${summary.filter(r => r.rel !== 'auth.users').map(r => `${r.rel}=${r.n}`).join(', ')}`);
for (const user of users) { const { error } = await admin.auth.admin.deleteUser(user.id); if (error) throw new Error(`deleteUser ${user.email}: ${error.message}`); }
sql(env, NAMES);
const left = (await qaUsers(admin)).length;
console.log(`Usuários @qa.test apagados: ${users.length}; restantes: ${left}`);
if (left) process.exitCode = 1;
