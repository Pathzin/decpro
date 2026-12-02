import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { LEGAL_VERSIONS, acceptedLegal } from "../src/lib/legal.ts";

const db = new PGlite();
const ua = "20000000-0000-4000-8000-000000000001", ub = "20000000-0000-4000-8000-000000000002";
async function asUser(user, callback) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${user || ""}',false)`);
  try { return await callback(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub','',false)"); }
}

before(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create schema decpro_private;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;`);
  await db.exec(readFileSync(new URL("../supabase/migrations/202611300001_romam_legal_acceptances.sql", import.meta.url), "utf8"));
});

test("signup form helper requires the unchecked-by-default box", () => {
  const form = new FormData();
  assert.equal(acceptedLegal(form), false);
  form.set("legal_accept", "on");
  assert.equal(acceptedLegal(form), true);
  assert.match(LEGAL_VERSIONS.terms, /^\d{4}-\d{2}-\d{2}$/);
});

test("acceptance is recorded only for the session user and readable only by them", async () => {
  await asUser(ua, () => db.query("select public.decpro_record_legal_acceptance($1,$2,'client_signup')", [LEGAL_VERSIONS.terms, LEGAL_VERSIONS.privacy]));
  const own = await asUser(ua, () => db.query("select user_id,terms_version,channel from public.legal_acceptances"));
  assert.deepEqual(own.rows, [{ user_id: ua, terms_version: LEGAL_VERSIONS.terms, channel: "client_signup" }]);
  assert.equal((await asUser(ub, () => db.query("select * from public.legal_acceptances"))).rows.length, 0);
  await assert.rejects(asUser(null, () => db.query("select public.decpro_record_legal_acceptance('2026-11-30','2026-11-30','client_signup')")), { code: "42501" });
  await assert.rejects(asUser(ua, () => db.query("select public.decpro_record_legal_acceptance('v1','2026-11-30','client_signup')")), { code: "23514" });
});

test("evidence is append-only and not writable directly", async () => {
  await assert.rejects(asUser(ua, () => db.query("insert into public.legal_acceptances(user_id,terms_version,privacy_version,channel) values($1,'2026-11-30','2026-11-30','client_signup')", [ua])), { code: "42501" });
  await assert.rejects(db.query("update public.legal_acceptances set terms_version='2026-01-01'"), { code: "55000" });
  await assert.rejects(db.query("delete from public.legal_acceptances"), { code: "55000" });
  await assert.rejects(db.query("truncate public.legal_acceptances"), { code: "55000" });
  const anon = await db.query("select has_function_privilege('anon','public.decpro_record_legal_acceptance(text,text,text)','EXECUTE') as allowed");
  assert.equal(anon.rows[0].allowed, false);
});
