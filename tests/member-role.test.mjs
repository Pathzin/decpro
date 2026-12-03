import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fixture, a, b, ua, ub } from './macrophase-fixture.mjs';

const outsider = '20000000-0000-4000-8000-000000000009';

// Owner decision: a plain member does not see finances, company settings or team management.
let db, rpc, as;
const denied = /Organization manager required/;
before(async () => {
  ({ db, rpc, as } = await fixture());
  await db.query("update organization_members set organization_id=$1,role='member' where user_id=$2", [a, ub]);
  await db.query("insert into auth.users(id,email) values($1,'outsider@example.test')", [outsider]);
  await db.query('insert into organization_members(organization_id,user_id) values($1,$2)', [b, outsider]);
  await db.query("insert into transactions(organization_id,kind,description,amount,due_date,status,category) values($1,'receita','Sinal',1000,'2036-01-10','pendente','Contrato')", [a]);
});
after(() => db?.close());

test('the owner keeps finances and settings', async () => {
  assert.ok(await as(ua, () => rpc('decpro_financial_summary', [a])));
  assert.ok(await as(ua, () => rpc('decpro_receivables_summary', [a])));
  assert.equal((await as(ua, () => db.query('select id from transactions'))).rows.length, 1);
  await as(ua, () => rpc('decpro_update_settings', [a, 'Empresa A', '11999999999', '12345678000190', 'Rua A, 1', 'Dona A']));
});

test('a member sees no financial summary, receivables or entries', async () => {
  const totals = await as(ub, () => rpc('decpro_financial_summary', [a]));
  assert.equal(JSON.stringify(totals).includes('1000'), false);
  await assert.rejects(as(ub, () => rpc('decpro_receivables_summary', [a])), denied);
  assert.equal((await as(ub, () => db.query('select id from transactions'))).rows.length, 0);
  await assert.rejects(as(ub, () => db.query("insert into transactions(organization_id,kind,description,amount,due_date,status,category) values($1,'despesa','X',1,'2036-01-10','pendente','X')", [a])), /row-level security/);
});

test('a member cannot change company settings', async () => {
  await assert.rejects(as(ub, () => rpc('decpro_update_settings', [a, 'Outro nome', '11999999999', '12345678000190', 'Rua A, 1', 'Membro'])), denied);
});

test('companies created by the admin start with an owner, not a member', async () => {
  const body = (await db.query("select string_agg(prosrc,' ') s from pg_proc where proname like '%decpro_admin_create_company'")).rows[0].s;
  assert.match(body, /organization_members\(organization_id,user_id,role\) values\(org_id,p_user_id,'owner'\)/);
});

test('the panel hides finance and settings for members and the pages redirect them', () => {
  assert.match(readFileSync('src/lib/workspace/manager-routes.ts', 'utf8'), /"\/financeiro", "\/configuracoes"/);
  for (const page of ['src/app/(workspace)/financeiro/page.tsx', 'src/app/(workspace)/configuracoes/page.tsx']) assert.match(readFileSync(page, 'utf8'), /requireManagerWorkspace\(\)/);
  assert.match(readFileSync('src/components/workspace/frame.tsx', 'utf8'), /manager\|\|!managerRoutes\.includes/);
});

test('another company never reads these finances', async () => {
  const totals = await as(outsider, () => rpc('decpro_financial_summary', [a]));
  assert.equal(JSON.stringify(totals).includes('1000'), false);
  await assert.rejects(as(outsider, () => rpc('decpro_receivables_summary', [a])), /Tenant access denied/);
  assert.equal((await as(outsider, () => db.query('select id from transactions'))).rows.length, 0);
});

test('the contracts page skips receivables for members instead of failing', () => {
  assert.match(readFileSync('src/app/(workspace)/contratos/page.tsx', 'utf8'), /workspace\.manager\?await receivables/);
});
