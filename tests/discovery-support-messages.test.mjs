import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fixture, a, b, ua, ub, customer } from './macrophase-fixture.mjs';
import { categoryLoader } from '../scripts/category-preview.mjs';
import ts from 'typescript';
import vm from 'node:vm';
import bcrypt from 'bcryptjs';
let db, rpc, as, p1, p2, conversation;
async function admin(fn, sensitive = true) {
  await rpc('decpro_issue_admin_challenge', [ua, ua, 600]);
  if (sensitive) await rpc('decpro_issue_sensitive_challenge', [ua, ua]);
  await db.query("select set_config('request.jwt.claim.session_id',$1,false)", [ua]);
  try { return await as(ua, fn); } finally { await db.exec("select set_config('request.jwt.claim.session_id','',false)"); }
}
before(async () => {
  ({ db, rpc, as } = await fixture());
  p1 = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'photographer','Dániel Silva','Studio Aurora','Assis','SP',true,true) returning id", [a])).rows[0].id;
  p2 = (await db.query("insert into provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'photographer','Other photographer','Other studio','Palmital','SP',true,true) returning id", [b])).rows[0].id;
  await db.query("insert into provider_service_areas(provider_id,city,state) values($1,'Cândido Mota','SP')", [p1]);
  conversation = (await db.query('insert into conversations(client_id,provider_id) values($1,$2) returning id', [customer, p1])).rows[0].id;
});
after(() => db?.close());
test('anonymous search matches company/person ignoring accents, case and spaces; refines category and base/service region', async () => {
  assert.equal((await rpc('decpro_public_search', ['  STUDIO   aurora  '])).rows[0].id, p1);
  assert.equal((await rpc('decpro_public_search', ['daniel'])).rows[0].id, p1);
  assert.equal((await rpc('decpro_public_search', ['daniel', 'photographer', 'Candido Mota', 'SP'])).total, 1);
  assert.equal((await rpc('decpro_public_search', ['daniel', 'photographer', 'Assis', 'SP'])).total, 1);
  assert.equal((await rpc('decpro_public_search', ['daniel', 'decorator'])).total, 0);
  assert.equal((await rpc('decpro_public_search', ['daniel', '', 'Palmital', 'SP'])).total, 0);
});
test('draft, private, blocked and inactive category never leak into public name search', async () => {
  for (const change of ["active=false", "public_discovery=false"]) {
    await db.query(`update provider_profiles set ${change} where id=$1`, [p1]);
    assert.equal((await rpc('decpro_public_search', ['daniel'])).total, 0);
    await db.query('update provider_profiles set active=true,public_discovery=true where id=$1', [p1]);
  }
  await db.query("update organizations set status='blocked' where id=$1", [a]);
  assert.equal((await rpc('decpro_public_search', ['daniel'])).total, 0);
  await db.query("update organizations set status='active' where id=$1", [a]);
  const result = await rpc('decpro_public_search', ['daniel']);
  assert.doesNotMatch(JSON.stringify(result), /encrypted_password|access_token|refresh_token|document_number|office_address/);
});
test('company identity shares an organization/profile but rejects normalized duplicates across businesses', async () => {
  await db.query("update organizations set name='Studio Aurora' where id=$1", [a]);
  assert.equal(await rpc('decpro_company_name_available', [' studio   AURORA ']), false);
  assert.equal(await as(ua, () => rpc('decpro_company_name_available', ['Studio Aurora', a])), true);
  assert.equal(await as(ub, () => rpc('decpro_company_name_available', ['Studio Aurora', a])), false);
  await assert.rejects(db.query("update organizations set name='STUDIO   AURORA' where id=$1", [b]), { code: '23505' });
  await db.query("update organizations set name='Studio Aurora Assis' where id=$1", [b]);
  assert.equal(await rpc('decpro_company_name_available', ['Studio Aurora Assis']), false);
});
test('competing normalized claims have exactly one winner and use a unique database index', async () => {
  const calls = ['Daniel Fotografias', 'daniel   fotografias'].map(name => db.query("insert into organizations(name,status) values($1,'pending') returning id", [name]));
  const outcomes = await Promise.allSettled(calls);
  assert.equal(outcomes.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(outcomes.find(result => result.status === 'rejected').reason.code, '23505');
  assert.match((await db.query("select pg_get_indexdef(indexrelid) d from pg_index where indrelid='decpro_private.company_names'::regclass and indisunique")).rows[0].d, /UNIQUE.*name_key/);
});
test('only a second server-issued session grant unlocks support; it is short-lived, not callable by JWTs', async () => {
  await assert.rejects(as(customer, () => rpc('decpro_admin_sensitive_records')), { code: '42501' });
  await assert.rejects(admin(() => rpc('decpro_admin_sensitive_records'), false), { code: '42501' });
  assert.ok((await admin(() => rpc('decpro_admin_companies'), false)).rows);
  await assert.rejects(as(ua, () => rpc('decpro_issue_sensitive_challenge', [ua, ua])), { code: '42501' });
  const records = await admin(() => rpc('decpro_admin_sensitive_records'));
  assert.ok(records.rows.some(row => row.provider_id === p1));
  const users = await admin(() => rpc('decpro_admin_sensitive_records', ['users']));
  assert.ok(users.rows.some(row => row.id === customer));
  assert.doesNotMatch(JSON.stringify([records, users]), /encrypted_password|password|token|secret|credential_version/);
  await db.exec("update decpro_private.sensitive_challenges set expires_at=now()-interval '1 second'");
  await assert.rejects(admin(() => rpc('decpro_admin_sensitive_records'), false), { code: '42501' });
});
test('documents are masked in normal and legacy DTOs; explicit full reveal is audited', async () => {
  await db.query("update organizations set document_number='52998224725' where id=$1", [a]);
  const rows = await admin(() => rpc('decpro_admin_sensitive_records'));
  assert.equal(rows.rows.find(row => row.id === a).document, '***.***.***-25');
  assert.doesNotMatch(JSON.stringify(await admin(() => rpc('decpro_admin_companies'))), /52998224725/);
  assert.equal(await admin(() => rpc('decpro_admin_reveal_document', [a])), '52998224725');
  assert.ok((await db.query("select 1 from decpro_admin_activity where action='sensitive_document_revealed'")).rows.length);
  await db.exec("update decpro_private.sensitive_challenges set expires_at=now()-interval '1 second'");
  assert.ok(await admin(() => rpc('decpro_provider_contact', [p2]), false));
  await assert.rejects(admin(() => rpc('decpro_admin_reveal_document', [a]), false), { code: '42501' });
});
test('only participants see messages/unread; a global admin receives no conversation bypass', async () => {
  await as(customer, () => rpc('decpro_send_message', [conversation, 'Preciso de um orçamento']));
  assert.equal((await as(ua, () => rpc('decpro_message_inbox_state'))).unread, 1);
  assert.equal((await as(ub, () => rpc('decpro_message_inbox_state'))).unread, 0);
  assert.equal((await as(ub, () => db.query('select * from messages where conversation_id=$1', [conversation]))).rows.length, 0);
  await as(ua, () => rpc('decpro_read_messages', [conversation]));
  assert.equal((await as(ua, () => rpc('decpro_message_inbox_state'))).unread, 0);
  assert.equal((await as(ua, () => rpc('decpro_message_inbox_state'))).sound, false);
  await as(ua, () => rpc('decpro_set_message_sound', [true]));
  assert.equal((await as(ua, () => rpc('decpro_message_inbox_state'))).sound, true);
  await admin(async () => { assert.equal(await rpc('decpro_conversation_member', [conversation]), true); });
  // A platform admin without membership of provider B has no special chat read.
  const other = (await db.query('insert into conversations(client_id,provider_id) values($1,$2) returning id', [customer, p2])).rows[0].id;
  await admin(async () => { assert.equal(await rpc('decpro_conversation_member', [other]), false); });
});
test('account closure requires both challenges and confirmation, keeps financial/communication rows and revokes stale JWT access', async () => {
  await assert.rejects(as(customer, () => rpc('decpro_admin_close_account', ['user', ub, 'EXCLUIR', 'Teste'])), { code: '42501' });
  await assert.rejects(admin(() => rpc('decpro_admin_close_account', ['user', ub, 'sim', 'Teste'])), { code: '23514' });
  await assert.rejects(admin(() => rpc('decpro_admin_close_account', ['user', ua, 'EXCLUIR', 'Teste'])), { code: '42501' });
  const independent = (await db.query("insert into provider_profiles(owner_user_id,company_name,professional_name,category_id,city,state,active,public_discovery) values($1,'Independent Business','Independent Name','photographer','Assis','SP',true,true) returning id", [ub])).rows[0].id;
  const otherThread = (await db.query('select id from conversations where provider_id=$1 and client_id=$2', [p2, customer])).rows[0].id;
  const contract = await as(ub, () => rpc('decpro_create_contract', [otherThread, 'Fotografia com retenção legal', 1000, 'fixed', 100, '2035-11-01']));
  await as(customer, () => rpc('decpro_accept_contract', [contract]));
  const today = (await db.query('select current_date::text as date')).rows[0].date;
  const payment = await as(customer, () => rpc('decpro_report_payment', [contract, 100, today]));
  await as(ub, () => rpc('decpro_confirm_contract_payment', [payment, true]));
  await db.query("insert into subscriptions(organization_id,plan,payment_status,approved_at) values($1,'monthly','paid',now())", [b]);
  const snapshot = async () => Promise.all(['client_contracts', 'contract_payments', 'transactions', 'messages', 'subscriptions'].map(async table => [table, (await db.query(`select to_jsonb(t) as row from ${table} t order by to_jsonb(t)::text`)).rows]));
  const before = await snapshot();
  await admin(() => rpc('decpro_admin_close_account', ['user', ub, 'EXCLUIR', 'Solicitação de encerramento']));
  assert.deepEqual(await snapshot(), before);
  assert.equal(await as(ub, () => rpc('decpro_account_access')), false);
  await assert.rejects(as(ub, () => rpc('decpro_message_inbox_state')), { code: '42501' });
  assert.equal((await as(ub, () => db.query('select * from organization_members'))).rows.length, 0);
  assert.equal((await rpc('decpro_public_search', ['Other studio'])).total, 0);
  await assert.rejects(db.query("update organizations set status='active' where id=$1", [b]), { code: '23514' });
  assert.equal((await db.query('select count(*)::int n from auth.users where id=$1', [ub])).rows[0].n, 1);
  await db.query('update provider_profiles set active=true,public_discovery=true where id=$1', [independent]);
  assert.equal(await rpc('decpro_visible_provider', [independent]), false, 'canonical publication excludes a closed owner even after a privileged reactivation attempt');
});
test('event tracking suppresses initial history, duplicate events/polls and refresh replay', () => {
  const { messageEventTracker } = categoryLoader()('src/lib/message-events.ts');
  const old = { id: randomUUID(), created_at: '2026-10-16T12:00:00Z' }, next = { id: randomUUID(), created_at: '2026-10-16T12:01:00Z' };
  const track = messageEventTracker();
  assert.equal(track([old]), false); assert.equal(track([old, next]), true); assert.equal(track([old, next]), false);
  assert.equal(messageEventTracker()([old, next]), false);
});
test('category geolocation requests only city-level accuracy and returns manual fallback on refusal/failure', async () => {
  const source = readFileSync('src/components/landing/location-category.tsx', 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  for (const outcome of ['allowed', 'denied', 'unsupported', 'reverse-failed']) {
    const exports = {}; let requests = 0;
    vm.runInNewContext(code, { exports, AbortSignal, navigator: { geolocation: outcome === 'unsupported' ? undefined : { getCurrentPosition(resolve, reject, options) { requests++; assert.equal(options.enableHighAccuracy, false); if(outcome === 'denied')reject(Error('denied'));else resolve({ coords: { latitude: -22.66123, longitude: -50.41234 } }); } } }, fetch: async (_url, options) => { assert.deepEqual(JSON.parse(options.body), { latitude: -22.66, longitude: -50.41 }); return { ok: outcome !== 'reverse-failed', json: async () => ({ city: 'Assis', state: 'SP' }) }; }, require: () => ({}) });
    const result = await exports.locateCity();
    assert.equal(result?.city || null, outcome === 'allowed' ? 'Assis' : null); assert.equal(requests, outcome === 'unsupported' ? 0 : 1);
  }
});
test('professional navigation retains Notifications and separates Messages; secrets stay server-only', () => {
  const config=readFileSync("src/lib/portal-navigation.ts","utf8"),sidebar=readFileSync("src/components/sidebar.tsx","utf8")+config,navigation=readFileSync("src/components/marketplace/professional-navigation.tsx","utf8")+config;
  for (const source of [sidebar, navigation]) { assert.match(source, /Mensagens/); assert.match(source, /Notificações/); assert.match(source, /PortalBadge|MessageBadge/); }
  const live = readFileSync('src/components/marketplace/message-inbox-live.tsx', 'utf8');
  assert.match(live, /pointerdown/); assert.match(live, /context.state !== "running"/); assert.match(live, /next.sound/);
  assert.doesNotMatch(live, /SERVICE_ROLE|ADMIN_SENSITIVE|localStorage|sessionStorage|Notification.requestPermission/);
});

test('the sensitive action requires base authorization, rate limit and real bcrypt before the server-only issuer', async () => {
  const code = ts.transpileModule(readFileSync('src/app/daniel/olimbo@@/decpro22/sensitive-actions.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  for (const mode of ['denied', 'limited', 'wrong', 'correct', 'unconfigured']) {
    let issued = 0, adminChecks = 0; const exports = {};
    vm.runInNewContext(code, { exports, Buffer, process: { env: { ADMIN_SENSITIVE_DATA_HASH: mode === 'unconfigured' ? '' : bcrypt.hashSync('additional-fixture-password', 4), SUPABASE_SERVICE_ROLE_KEY: 'local-fixture-only', NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid' } }, require(name) {
      if (name === 'bcryptjs') return bcrypt;
      if (name === '@/lib/admin') return { requireAdmin: async () => { adminChecks++; if (mode === 'denied') throw Error('denied'); return { user: { id: ua }, sessionId: ua, supabase: {} }; } };
      if (name === '@/lib/admin-attempts') return { takeChallengeAttempt: async () => mode !== 'limited' };
      if (name === '@/lib/admin-sensitive-destination') return { sensitiveDestination: () => '/daniel/olimbo@@/decpro22/clientes' };
      if (name === '@supabase/supabase-js') return { createClient: (_url, _key, options) => { assert.equal(options.auth.persistSession, false); return { rpc: async (name, args) => { assert.equal(name, 'decpro_issue_sensitive_challenge'); assert.deepEqual(JSON.parse(JSON.stringify(args)), { p_user_id: ua, p_session_id: ua }); issued++; return { error: null }; } }; } };
      if (name === 'next/navigation') return { redirect: path => { throw Error('REDIRECT:' + path); } };
      return {};
    } });
    const form = new FormData(); form.set('answer', mode === 'wrong' ? 'wrong-fixture' : 'additional-fixture-password');
    if (mode === 'denied') await assert.rejects(exports.verifySensitiveAdmin({}, form), /denied/);
    else if (mode === 'correct') { await assert.rejects(exports.verifySensitiveAdmin({}, form), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/clientes/); assert.equal(adminChecks, 2); }
    else { const result = await exports.verifySensitiveAdmin({}, form); assert.ok(result.error); assert.doesNotMatch(JSON.stringify(result), /fixture-password|local-fixture-only|\$2[aby]/); }
    assert.equal(issued, mode === 'correct' ? 1 : 0);
  }
});

test('existing conflicting companies abort migration without changing names or installing partial controls', async () => {
  const previous = await fixture({ through: '202610160001_decpro_platform_controls_hotfix.sql' });
  try {
    await previous.db.query("insert into provider_profiles(organization_id,company_name) values($1,'Conflict Business'),($2,'CONFLICT   BUSINESS')", [a, b]);
    await assert.rejects(previous.db.exec(readFileSync('supabase/migrations/202610160002_decpro_discovery_support_messages.sql', 'utf8')), error => error.code === '23505' && error.detail.includes(a) && error.detail.includes(b));
    await previous.db.exec('rollback');
    assert.equal((await previous.db.query("select to_regclass('decpro_private.company_names') as name")).rows[0].name, null);
    assert.equal((await previous.db.query('select count(*)::int n from provider_profiles')).rows[0].n, 2);
  } finally { await previous.db.close(); }
});
