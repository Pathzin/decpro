import {readFileSync} from '../scripts/source-files.mjs';
import { test } from "node:test";
import assert from "node:assert/strict";
import {readdirSync} from 'node:fs';
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import vm from "node:vm";
import ts from "typescript";
import bcrypt from "bcryptjs";

const requireModule = createRequire(import.meta.url);
const testDirectory = dirname(fileURLToPath(import.meta.url));

function load(file, dependencies, env = {}) {
  const source = readFileSync(join(testDirectory, "..", file), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, Buffer, Date, Headers, URL, crypto: globalThis.crypto, process: { env },
    require(name) {
      if (name === "server-only") return {};
      if (name === "@/lib/registration-fields") return load("src/lib/registration-fields.ts", {});
      if (name === "@/lib/admin-path") return load("src/lib/admin-path.ts", {});
      if (name === "@/lib/landing-destination") return load("src/lib/landing-destination.ts", {});
      if (name === "@/lib/registration-access") return load("src/lib/registration-access.ts", {});
      if (name === "@/lib/legal") return load("src/lib/legal.ts", {});
      if (name === "@/lib/marketplace/profile-options") return load("src/lib/marketplace/profile-options.ts", {});
      if (name === "@/lib/plans") return load("src/lib/plans.ts", {});
      if (name in dependencies) return dependencies[name];
      if (name === "@/lib/admin-challenge") return { registerAdminChallenge: async () => false };
      if (name === "@/lib/marketplace/account") return load("src/lib/marketplace/account.ts", dependencies, env);
      return requireModule(name);
    },
  }, { filename: file });
  return exports;
}

function redirect(path) { throw new Error(`REDIRECT:${path}`); }

function adminHarness({ user = true, member = true, databaseError = false, databaseChallenge = false, claimsFailure = false, sessionId = "session-a" } = {}) {
  let cookie;
  const supabase = {
    rpc: async () => ({ data: databaseChallenge, error: null }),
    schema: () => supabase,
    from: () => { const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: member ? { user_id: "user-a", is_admin: true } : null, error: databaseError }) }; return query; },
    auth: { getClaims: async () => { if (claimsFailure) throw new Error("Session unavailable"); return { data: { claims: { sub: "user-a", session_id: sessionId } } }; } },
  };
  const admin = load("src/lib/admin.ts", {
    "next/headers": { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) },
    "next/navigation": { redirect },
    "@/lib/auth": { requireIdentity: async (path) => { if (!user) redirect(path); return { user: { id: "user-a" }, supabase }; } },
  }, { ADMIN_CHALLENGE_SECRET: randomBytes(32).toString("hex"), NODE_ENV: "production" });
  return { admin, setCookie: value => { cookie = value; } };
}

test("workspace routes fail closed for every organization status", () => {
  const auth = load("src/lib/auth.ts", { "next/navigation": { redirect }, "@/lib/supabase/server": {} });
  assert.equal(auth.workspacePath(null), "/onboarding");
  assert.equal(auth.workspacePath({ status: "pending" }), "/aguardando-liberacao");
  assert.equal(auth.workspacePath({ status: "blocked" }), "/acesso-bloqueado");
  assert.equal(auth.workspacePath({ status: "active" }), "/dashboard");
  assert.equal(auth.workspacePath({ status: "unexpected" }), "/acesso-bloqueado");
});

test("administrator authorization requires a verified identity and membership", async () => {
  await assert.rejects(adminHarness({ user: false }).admin.requireAdmin(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/entrar$/);
  await assert.rejects(adminHarness({ member: false }).admin.requireAdmin(), /forbidden/);
  await assert.rejects(adminHarness({ databaseError: true }).admin.requireAdmin(), /permissão administrativa/);
  await assert.rejects(adminHarness().admin.requireAdmin(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/verificacao/);
});

test("verified administrator passes the unchanged server guard at the new base", async () => {
  const accepted = adminHarness({ databaseChallenge: true });
  accepted.setCookie(accepted.admin.createChallengeToken("user-a", "session-a"));
  assert.equal((await accepted.admin.requireAdmin()).user.id, "user-a");
  const denied = adminHarness();
  denied.setCookie(denied.admin.createChallengeToken("user-a", "session-a"));
  await assert.rejects(denied.admin.requireAdmin(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/verificacao/);
});

test("administrative identity redirects absent, rejected and unreadable sessions without granting access", async () => {
  for (const mode of ["absent", "error", "throw"]) {
    const supabase = { auth: { getUser: async () => { if (mode === "throw") throw new Error("Session unavailable"); return { data: { user: mode === "error" ? { id: "untrusted" } : null }, error: mode === "error" ? new Error("Invalid session") : null }; } } };
    const auth = load("src/lib/auth.ts", { "next/navigation": { redirect }, "@/lib/supabase/server": { createClient: async () => supabase }, "@/lib/marketplace/account": {} });
    await assert.rejects(auth.requireIdentity("/daniel/olimbo@@/decpro22/entrar"), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/entrar$/);
    assert.equal((await auth.getIdentity({ tolerateSessionFailure: true })).user, null);
    if (mode === "throw") await assert.rejects(auth.getIdentity(), /Session unavailable/);
  }
  await assert.rejects(adminHarness({ claimsFailure: true }).admin.requireAdmin(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/entrar$/);
});

test("administrative root resolves all server guards before redirecting to companies", async () => {
  for (const options of [{ user: false }, { member: false }, {}, { databaseChallenge: true }]) {
    const harness = adminHarness(options);
    if (options.databaseChallenge) harness.setCookie(harness.admin.createChallengeToken("user-a", "session-a"));
    const page = load("src/app/daniel/olimbo@@/decpro22/page.tsx", { "@/lib/admin": harness.admin, "next/navigation": { redirect } });
    const expected = !options.user && options.user !== undefined ? "/daniel/olimbo@@/decpro22/entrar" : options.member === false ? "/daniel/olimbo@@/decpro22/entrar?error=forbidden" : options.databaseChallenge ? "/daniel/olimbo@@/decpro22/empresas" : "/daniel/olimbo@@/decpro22/verificacao";
    await assert.rejects(page.default(), error => error.message === `REDIRECT:${expected}`);
  }
});

test("proxy redirects administrative session failures before rendering while keeping login reachable", async () => {
  const handler = load("src/proxy.ts", { "@/lib/security-headers": { contentSecurityPolicy: () => "default-src 'self'" }, "@supabase/ssr": { createServerClient: () => ({ auth: { getClaims: async () => { throw new Error("Session unavailable"); } } }) } });
  for (const pathname of ["/daniel/olimbo@@/decpro22", "/daniel/olimbo@@/decpro22/empresas", "/daniel/olimbo@@/decpro22/verificacao", "/daniel/olimbo@@/decpro22/entrar"]) {
    const response = await handler.proxy({ nextUrl: { pathname }, url: `https://decpro.example.test${pathname}`, headers: new Headers(), cookies: { getAll: () => [] } });
    assert.equal(response.status, pathname.endsWith("/entrar") ? 200 : 307);
    assert.equal(response.headers.get("location"), pathname.endsWith("/entrar") ? null : "https://decpro.example.test/daniel/olimbo@@/decpro22/entrar");
  }
});

test("retired administrative routes return 404 without authentication or redirects", async () => {
  const handler = load("src/proxy.ts", {
    "@/lib/security-headers": {},
    "@supabase/ssr": { createServerClient() { throw new Error("Must not authenticate retired routes"); } },
  });
  for (const pathname of ["/admin", "/admin/entrar", "/admin/verificacao", "/admin/empresas/example"]) {
    const response = await handler.proxy({ nextUrl: { pathname } });
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("location"), null);
    const body = await response.text();
    assert.ok(!body.includes("sitedoamor") && !body.includes("olimbo"));
  }
});

test("administrative logout revokes the grant and Supabase session before redirect", async () => {
  const calls = [];
  const actions = load("src/app/auth/actions.ts", {
    "next/headers": { cookies: async () => ({ delete: name => calls.push(name) }) },
    "next/navigation": { redirect },
    "@/lib/admin": { ADMIN_COOKIE: "fixture-admin-cookie", ADMIN_LOGIN_COOKIE: "fixture-login-cookie" },
    "@/lib/auth": {}, "@/lib/organization-input": {}, "@/lib/marketplace/account": {},
    "@/lib/supabase/server": { createClient: async options => { assert.equal(options.requireCookieWrites,true);return ({ rpc: async name => calls.push(name), auth: { signOut: async () => { calls.push("signOut"); return { error: null }; } } });} },
  });
  await assert.rejects(actions.logout(), /REDIRECT:\/entrar$/);
  assert.deepEqual(calls, ["fixture-admin-cookie", "fixture-login-cookie", "decpro_revoke_admin_challenge", "signOut"]);
});

test("administrative pages and internal links exist only at the new route base", () => {
  function files(directory) { return readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(join(directory, entry.name)) : [join(directory, entry.name)]); }
  const root = join(testDirectory, "..", "src");
  const sources = files(root).filter(file => /\.[cm]?[jt]sx?$/.test(file));
  assert.ok(sources.some(file => file.endsWith(join("daniel", "olimbo@@", "decpro22", "entrar", "page.tsx"))));
  assert.ok(!sources.some(file => file.includes(join("app", "admin") + "/") || file.includes(join("app", "admin") + "\\")));
  for (const file of sources.filter(file => !file.endsWith("proxy.ts"))) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /["'`]\/admin(?:[\/"'`?#]|$)/, file);
  }
});

test("challenge cookie rejects forgery, another user, another session and expiration", async () => {
  const { admin, setCookie } = adminHarness();
  const token = admin.createChallengeToken("user-a", "session-a");
  setCookie(token);
  assert.equal(await admin.hasAdminChallenge("user-a", "session-a"), true);
  assert.equal(await admin.hasAdminChallenge("user-b", "session-a"), false);
  assert.equal(await admin.hasAdminChallenge("user-a", "session-b"), false);
  setCookie(token.slice(0, -1) + (token.endsWith("a") ? "b" : "a"));
  assert.equal(await admin.hasAdminChallenge("user-a", "session-a"), false);
  setCookie("malformed");
  assert.equal(await admin.hasAdminChallenge("user-a", "session-a"), false);
  setCookie(token);
  const originalNow = Date.now;
  try {
    Date.now = () => originalNow() + 11 * 60 * 1000;
    assert.equal(await admin.hasAdminChallenge("user-a", "session-a"), false);
  } finally { Date.now = originalNow; }
  assert.equal(admin.adminCookieOptions.httpOnly, true);
  assert.equal(admin.adminCookieOptions.secure, true);
  assert.equal(admin.adminCookieOptions.sameSite, "lax");
});

test("administrative mutations recheck authorization before calling the RPC", async () => {
  let called = false;
  const actions = load("src/app/daniel/olimbo@@/decpro22/actions.ts", {
    "next/headers": {}, "next/navigation": {}, "next/cache": {}, "@/lib/supabase/server": {},
    "@/lib/admin-attempts": {},
    "@/lib/admin": { requireAdmin: async () => { called = true; redirect("/daniel/olimbo@@/decpro22/verificacao"); } },
  });
  await assert.rejects(actions.setOrganizationStatus({}, new FormData()), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/verificacao/);
  assert.equal(called, true);
});

test("incorrect bcrypt response never issues an administrative cookie", async () => {
  const answer = randomBytes(16).toString("hex");
  let cookieWritten = false;
  const actions = load("src/app/daniel/olimbo@@/decpro22/actions.ts", {
    "next/headers": { cookies: async () => ({ delete() {}, set() { cookieWritten = true; } }) },
    "next/navigation": { redirect }, "next/cache": {}, "@/lib/supabase/server": {},
    "@/lib/admin": { requireAdminLogin: async () => ({ user: { id: "user-a" }, sessionId: "session-a" }) },
    "@/lib/admin-attempts": { takeChallengeAttempt: () => true },
  }, { ADMIN_SECURITY_ANSWER_HASH: await bcrypt.hash(answer, 4), ADMIN_SECURITY_QUESTION: "Pergunta de teste", ADMIN_CHALLENGE_SECRET: randomBytes(32).toString("hex") });
  const form = new FormData();
  form.set("answer", randomBytes(16).toString("hex"));
  assert.match((await actions.verifyAdmin({}, form)).error, /Resposta incorreta/);
  assert.equal(cookieWritten, false);
});

test("challenge attempts always use the distributed RPC and fail closed", async () => {
  const limiter = load("src/lib/admin-attempts.ts", {});
  const client={rpc:async name=>{assert.equal(name,"decpro_take_admin_attempt");return {data:true,error:null};}};
  assert.equal(await limiter.takeChallengeAttempt(client),true);
  assert.equal(await limiter.takeChallengeAttempt({rpc:async()=>({data:true,error:{code:"42501"}})}),false);
  assert.equal(await limiter.takeChallengeAttempt({rpc:async()=>({data:false,error:null})}),false);
});

function loginHarness({ authError = false, member = true, databaseError = false } = {}) {
  const userId = randomBytes(16).toString("hex");
  const accessToken = randomBytes(32).toString("hex");
  const events = [];
  const query = {
    select(columns) { events.push(["select", columns]); return this; },
    eq(column, value) { events.push(["eq", column, value]); return this; },
    setHeader(name, value) { events.push(["header", name, value]); return this; },
    async maybeSingle() { return { data: member ? { user_id: userId, is_admin: true } : null, error: databaseError ? { code: "42501" } : null }; },
  };
  const supabase = {
    schema(name) { events.push(["schema", name]); return this; },
    from(table) { events.push(["from", table]); return query; },
    auth: {
      async signInWithPassword() { events.push(["signin"]); return { data: { user: { id: userId }, session: { access_token: accessToken } }, error: authError }; },
      async getClaims(token) { assert.equal(token, accessToken); return { data: { claims: { sub: userId, session_id: "session-a" } }, error: null }; },
      async signOut() { events.push(["signout"]); return { error: null }; },
    },
  };
  const env = { ADMIN_CHALLENGE_SECRET: randomBytes(32).toString("hex") };
  const admin = load("src/lib/admin.ts", { "next/headers": {}, "next/navigation": {}, "@/lib/auth": {} }, env);
  const actions = load("src/app/daniel/olimbo@@/decpro22/actions.ts", {
    "next/headers": { cookies: async () => ({ delete: name => events.push(["delete", name]), set: name => events.push(["set", name]) }) },
    "next/navigation": { redirect }, "next/cache": {}, "@/lib/admin-attempts": {},
    "@/lib/admin": admin,
    "@/lib/supabase/server": { createClient: async options => { events.push(["client", options.requireCookieWrites]); return supabase; } },
  }, env);
  const form = new FormData();
  form.set("email", "admin@example.invalid");
  form.set("password", randomBytes(20).toString("hex"));
  return { actions, form, events, userId, accessToken };
}

test("invalid administrative credentials do not query membership", async () => {
  const { actions, form, events } = loginHarness({ authError: true });
  assert.equal((await actions.adminLogin({}, form)).error, "Usuário ou senha incorretos.");
  assert.equal(events.some(([event]) => event === "from"), false);
});

test("administrative login uses returned user and fresh token, without organizations", async () => {
  const { actions, form, events, userId, accessToken } = loginHarness();
  await assert.rejects(actions.adminLogin({}, form), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/verificacao$/);
  assert.ok(events.some(event => event[0] === "client" && event[1] === true));
  assert.ok(events.some(event => event[0] === "eq" && event[1] === "user_id" && event[2] === userId));
  assert.ok(events.some(event => event[0] === "header" && event[1] === "Authorization" && event[2] === `Bearer ${accessToken}`));
  assert.deepEqual(events.filter(event => event[0] === "from").map(event => event[1]), ["platform_admins"]);
  assert.equal(events.some(([event]) => event === "signout"), false);
});

test("valid credentials without administrative membership are refused", async () => {
  const { actions, form, events } = loginHarness({ member: false });
  assert.equal((await actions.adminLogin({}, form)).error, "Acesso administrativo não autorizado.");
  assert.ok(events.some(([event]) => event === "signout"));
});

test("membership query errors are distinct from denial and preserve the new session", async () => {
  const { actions, form, events } = loginHarness({ databaseError: true });
  assert.match((await actions.adminLogin({}, form)).error, /Não foi possível verificar a permissão/);
  assert.equal(events.some(([event]) => event === "signout"), false);
});

test("administrative SSR client propagates cookie persistence failures", async () => {
  let config;
  const server = load("src/lib/supabase/server.ts", {
    "next/headers": { cookies: async () => ({ getAll: () => [], set() { throw new Error("cookie write failed"); } }) },
    "@supabase/ssr": { createServerClient: (_url, _key, options) => { config = options; return {}; } },
  });
  await server.createClient({ requireCookieWrites: true });
  assert.throws(() => config.cookies.setAll([{ name: "session", value: randomBytes(12).toString("hex"), options: {} }]), /cookie write failed/);
  await server.createClient();
  assert.doesNotThrow(() => config.cookies.setAll([{ name: "session", value: "", options: {} }]));
});

test("real SSR SDK persists login cookies and recognizes the user on the next request", async () => {
  const { createServerClient } = requireModule("@supabase/ssr");
  const userId = randomBytes(16).toString("hex");
  const user = { id: userId, aud: "authenticated", role: "authenticated", email: "admin@example.invalid", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  const now = Math.floor(Date.now() / 1000);
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const accessToken = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: userId, role: "authenticated", aud: "authenticated", exp: now + 3600, iat: now, session_id: randomBytes(16).toString("hex") })}.${randomBytes(32).toString("base64url")}`;
  const cookieJar = new Map();
  const queries = [];
  const fakeFetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("/token")) return Response.json({ user, access_token: accessToken, refresh_token: randomBytes(32).toString("hex"), token_type: "bearer", expires_in: 3600 });
    if (url.pathname.endsWith("/user")) return Response.json(user);
    if (url.pathname.endsWith("/platform_admins")) {
      assert.equal(new Headers(init.headers).get("Authorization"), `Bearer ${accessToken}`);
      assert.equal(url.searchParams.get("user_id"), `eq.${userId}`);
      queries.push(url.pathname);
      return Response.json([{ user_id: userId }]);
    }
    throw new Error(`Unexpected request: ${url.pathname}`);
  };
  const server = load("src/lib/supabase/server.ts", {
    "next/headers": { cookies: async () => ({
      getAll: () => [...cookieJar].map(([name, value]) => ({ name, value })),
      set: (name, value) => { if (value) cookieJar.set(name, value); else cookieJar.delete(name); },
    }) },
    "@supabase/ssr": { createServerClient: (url, key, options) => createServerClient(url, key, { ...options, global: { fetch: fakeFetch } }) },
  }, { NEXT_PUBLIC_SUPABASE_URL: "https://decpro-test.invalid", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: `sb_publishable_${randomBytes(20).toString("hex")}` });
  const admin = load("src/lib/admin.ts", { "next/headers": {}, "next/navigation": {}, "@/lib/auth": {} });
  const client = await server.createClient({ requireCookieWrites: true });
  const { data, error } = await client.auth.signInWithPassword({ email: user.email, password: randomBytes(20).toString("hex") });
  assert.equal(error, null);
  assert.ok(cookieJar.size > 0);
  assert.equal((await admin.findPlatformAdmin(client, data.user.id, data.session.access_token)).data.user_id, userId);
  const nextRequestClient = await server.createClient();
  assert.equal((await nextRequestClient.auth.getUser()).data.user.id, userId);
  assert.equal((await admin.findPlatformAdmin(nextRequestClient, userId)).data.user_id, userId);
  assert.equal(queries.length, 2);
});

function signupHarness({ mismatch = false, wrongEmail = false, noSession = false, signupError = false, rpcError = false } = {}) {
  const events = [];
  const user = { id: randomBytes(16).toString("hex"), email: "decoradora@example.invalid" };
  const supabase = {
    auth: {
      async signOut(options) { events.push(["signout", options.scope]); return { error: null }; },
      async signUp(input) { events.push(["signup", input]); return { data: { user, session: noSession ? null : { user } }, error: signupError }; },
      async getUser() { events.push(["getUser"]); return { data: { user: { id: mismatch ? "previous-admin" : user.id, email: wrongEmail ? "admin@example.invalid" : user.email } }, error: null }; },
    },
    async rpc(name, params) { events.push(["rpc", name, params]); return name === "decpro_public_category_page" ? { data: { rows: [{ id: "photographer", active: true }], total: 1 }, error: null } : { data: name === 'decpro_registration_access' ? 'saas' : name === 'create_organization' ? '10000000-0000-4000-8000-000000000099' : null, error: rpcError }; },
  };
  const input = load("src/lib/organization-input.ts", {});
  const actions = load("src/app/auth/actions.ts", {
    "next/headers": { cookies: async () => ({ delete: name => events.push(["delete", name]) }) },
    "next/navigation": { redirect }, "@/lib/admin": { ADMIN_COOKIE: "decpro-admin-challenge" },
    "@/lib/organization-input": input,
    "@/lib/supabase/server": { createClient: async options => { assert.equal(options.requireCookieWrites, true); return supabase; } },
    "@/lib/auth": {},
  });
  const form = new FormData();
  form.set("full_name", "Decoradora de Teste");
  form.set("category_id", "photographer");
  form.set("email", user.email);
  const password = randomBytes(20).toString("hex");
  form.set("password", password);
  form.set("confirm_password", password);
  form.set("name", "Atelier de Teste");
  form.set("document_number", "529.982.247-25");
  form.set("phone", "(11) 99999-9999");
  form.set("office_address", "Endereço fictício de teste");
  form.set("legal_accept", "on");
  return { actions, form, events };
}

test("signup replaces the prior session and creates a pending organization from submitted data", async () => {
  const { actions, form, events } = signupHarness();
  await assert.rejects(actions.signup({}, form), /REDIRECT:\/aguardando-liberacao$/);
  assert.ok(events.findIndex(([event]) => event === "signout") < events.findIndex(([event]) => event === "signup"));
  const signupInput = events.find(([event]) => event === "signup")[1];
  assert.equal(signupInput.email, form.get("email"));
  assert.equal(signupInput.password, form.get("password"));
  assert.equal(signupInput.options.data.full_name, form.get("full_name"));
  const identity = events.find(([event,name]) => event === "rpc" && name === "decpro_save_identity");
  assert.equal(identity[2].p_full_name, form.get("full_name"));
  const rpc = events.find(([event,name]) => event === "rpc" && name === "create_organization");
  assert.equal(rpc[1], "create_organization");
  assert.equal(rpc[2].p_name, form.get("name"));
  assert.equal(rpc[2].p_document_number, "52998224725");
  assert.equal(rpc[2].p_phone, "+5511999999999");
  assert.equal(rpc[2].p_office_address, form.get("office_address"));
  assert.ok(events.some(event => event[0] === "delete" && event[1] === "decpro-admin-challenge"));
});

test("signup never calls the organization RPC with a prior admin identity or wrong email", async () => {
  for (const options of [{ mismatch: true }, { wrongEmail: true }, { noSession: true }]) {
    const { actions, form, events } = signupHarness(options);
    assert.match((await actions.signup({}, form)).error, /validar a sessão da nova conta/);
    assert.equal(events.some(([event, name]) => event === "rpc" && !["decpro_public_category_page", "decpro_company_name_available"].includes(name)), false);
    assert.equal(events.filter(([event]) => event === "signout").length, 2);
  }
});

test("invalid signup inputs fail before modifying the previous session", async () => {
  for (const [field, value] of [["confirm_password", "different"], ["phone", ""], ["document_number", ""], ["office_address", ""], ["legal_accept", ""]]) {
    const { actions, form, events } = signupHarness();
    form.set(field, value);
    assert.ok((await actions.signup({}, form)).error);
    assert.equal(events.length, 0);
  }
});

test("signup errors never create an organization; RPC failures keep the new account for fallback", async () => {
  const rejected = signupHarness({ signupError: true });
  assert.ok((await rejected.actions.signup({}, rejected.form)).error);
  assert.equal(rejected.events.some(([event, name]) => event === "rpc" && !["decpro_public_category_page", "decpro_company_name_available"].includes(name)), false);
  const failedRpc = signupHarness({ rpcError: true });
  assert.match((await failedRpc.actions.signup({}, failedRpc.form)).error, /Sua conta foi criada/);
  assert.equal(failedRpc.events.filter(([event]) => event === "signout").length, 1);
});

test("onboarding uses the same four business parameters and keeps existing workspace guards", async () => {
  const input = load("src/lib/organization-input.ts", {});
  const calls = [];
  const actions = load("src/app/auth/actions.ts", {
    "next/headers": {}, "next/navigation": { redirect }, "@/lib/admin": {}, "@/lib/supabase/server": {},
    "@/lib/organization-input": input,
    "@/lib/auth": {
      requireWorkspacePage: async path => { assert.equal(path, "/onboarding"); return { supabase: { rpc: async (name, values) => { calls.push([name, values]); return name === "decpro_public_category_page" ? { data: { rows: [{ id: "photographer", active: true }] }, error: null } : { data: name === 'decpro_registration_access' ? 'saas' : null, error: null }; } } }; },
      getWorkspaceFresh: async () => ({ organization: { id: "10000000-0000-4000-8000-000000000099", status: "pending" } }),
      workspacePath: () => "/aguardando-liberacao",
    },
  });
  const { form } = signupHarness();
  await assert.rejects(actions.createOrganization({}, form), /REDIRECT:\/aguardando-liberacao$/);
  const creation = calls.find(([name]) => name === "create_organization");
  assert.ok(creation);
  assert.deepEqual(Object.keys(creation[1]).sort(), ["p_document_number", "p_name", "p_office_address", "p_phone"]);
  assert.ok(calls.some(([name]) => name === "decpro_initialize_workspace_provider"));
});

test("administrative list includes the new business fields without changing owner email", () => {
  const parser = load("src/lib/admin-organizations.ts", {});
  const [organization] = parser.parseOrganizations([{ organization_id: "org-test", organization_name: "Atelier de Teste", owner_full_name: "Decoradora de Teste", owner_email: "decoradora@example.invalid", document_number: "00000000000", phone: "(11) 99999-9999", office_address: "Endereço fictício de teste", created_at: new Date().toISOString(), status: "pending" }]);
  assert.equal(organization.ownerEmail, "decoradora@example.invalid");
  assert.equal(organization.documentNumber, "00000000000");
  assert.equal(organization.phone, "(11) 99999-9999");
  assert.equal(organization.officeAddress, "Endereço fictício de teste");
});

test("real SSR signup replaces administrative cookies and uses the decorator token for the RPC", async () => {
  const { createServerClient } = requireModule("@supabase/ssr");
  const jar = new Map();
  const makeSession = email => {
    const user = { id: randomBytes(16).toString("hex"), email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
    const access_token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, role: "authenticated" })}.${randomBytes(32).toString("base64url")}`;
    return { user, access_token, refresh_token: randomBytes(32).toString("hex"), token_type: "bearer", expires_in: 3600 };
  };
  const adminSession = makeSession("admin@example.invalid");
  const decoratorSession = makeSession("decoradora@example.invalid");
  let rpcCalled = false;
  const fakeFetch = async (input, init) => {
    const url = new URL(String(input));
    const bearer = new Headers(init.headers).get("Authorization");
    if (url.pathname.endsWith("/token")) return Response.json(adminSession);
    if (url.pathname.endsWith("/logout")) {
      assert.equal(url.searchParams.get("scope"), "local");
      return new Response(null, { status: 204 });
    }
    if (url.pathname.endsWith("/signup")) {
      const body = JSON.parse(init.body);
      assert.equal(body.email, decoratorSession.user.email);
      assert.equal(body.data.full_name, "Decoradora de Teste");
      return Response.json(decoratorSession);
    }
    if (url.pathname.endsWith("/user")) return Response.json(bearer === `Bearer ${decoratorSession.access_token}` ? decoratorSession.user : adminSession.user);
    if (url.pathname.endsWith("/decpro_public_category_page")) return Response.json({ total: 1, rows: [{ id: "photographer", active: true }] });
    if (url.pathname.endsWith('/decpro_registration_access')) return Response.json('saas');
    if (url.pathname.endsWith("/decpro_initialize_workspace_provider")) { assert.equal(bearer, `Bearer ${decoratorSession.access_token}`); assert.equal(JSON.parse(init.body).p_category, "photographer"); return Response.json("fixture-profile"); }
    if (url.pathname.endsWith("/decpro_save_identity")) {assert.equal(bearer, `Bearer ${decoratorSession.access_token}`);assert.equal(JSON.parse(init.body).p_full_name,"Decoradora de Teste");return Response.json(null);}
    if (url.pathname.endsWith("/decpro_record_legal_acceptance")) { assert.equal(bearer, `Bearer ${decoratorSession.access_token}`); assert.equal(JSON.parse(init.body).p_channel, "provider_signup"); return Response.json(null); }
    if (url.pathname.endsWith("/create_organization")) {
      assert.equal(bearer, `Bearer ${decoratorSession.access_token}`);
      assert.deepEqual(Object.keys(JSON.parse(init.body)).sort(), ["p_document_number", "p_name", "p_office_address", "p_phone"]);
      rpcCalled = true;
      return Response.json("10000000-0000-4000-8000-000000000099");
    }
    throw new Error("Unexpected SDK request");
  };
  const cookieStore = {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name, value) => { if (value) jar.set(name, value); else jar.delete(name); },
    delete: name => jar.delete(name),
  };
  const server = load("src/lib/supabase/server.ts", {
    "next/headers": { cookies: async () => cookieStore },
    "@supabase/ssr": { createServerClient: (url, key, options) => createServerClient(url, key, { ...options, global: { fetch: fakeFetch } }) },
  }, { NEXT_PUBLIC_SUPABASE_URL: "https://decpro-test.invalid", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: `sb_publishable_${randomBytes(20).toString("hex")}` });
  await (await server.createClient({ requireCookieWrites: true })).auth.signInWithPassword({ email: adminSession.user.email, password: randomBytes(20).toString("hex") });
  jar.set("decpro-admin-challenge", randomBytes(20).toString("hex"));
  const actions = load("src/app/auth/actions.ts", {
    "next/headers": { cookies: async () => cookieStore }, "next/navigation": { redirect },
    "@/lib/admin": { ADMIN_COOKIE: "decpro-admin-challenge" }, "@/lib/auth": {},
    "@/lib/supabase/server": server, "@/lib/organization-input": load("src/lib/organization-input.ts", {}),
  });
  const { form } = signupHarness();
  await assert.rejects(actions.signup({}, form), /REDIRECT:\/aguardando-liberacao$/);
  assert.equal(rpcCalled, true);
  assert.equal(jar.has("decpro-admin-challenge"), false);
  const { data } = await (await server.createClient()).auth.getUser();
  assert.equal(data.user.id, decoratorSession.user.id);
  assert.equal(data.user.email, form.get("email"));
  assert.notEqual(data.user.id, adminSession.user.id);
});

test("plans preserve canonical prices and WhatsApp includes only approved contact fields", () => {
  const plans = load("src/lib/plans.ts", {});
  assert.equal(plans.plans.find(plan => plan.id === "monthly").price, "R$ 49,90");
  assert.equal(plans.plans.find(plan => plan.id === "quarterly").price, "R$ 139,99");
  assert.equal(plans.plans.find(plan => plan.id === "annual").price, "R$ 579,90");
  const url = new URL(plans.whatsappUrl({ organizationName: "Atelier & Flores", fullName: "Decoradora Teste", email: "decoradora@example.invalid", planId: "quarterly", document_number: "sensitive-document", office_address: "sensitive-address", token: "sensitive-token" }));
  assert.equal(url.hostname, "wa.me");
  assert.equal(url.pathname, "/5518996716753");
  const message = url.searchParams.get("text");
  for (const text of ["Atelier & Flores", "Decoradora Teste", "decoradora@example.invalid", "Trimestral", "R$ 139,99"]) assert.ok(message.includes(text));
  assert.equal(message.includes("sensitive-"), false);
});

function planActionHarness({ paymentStatus = "awaiting_plan", rpcError = false, unauthorized = false } = {}) {
  const calls = [];
  const plans = load("src/lib/plans.ts", {});
  const workspace = { organization: { id: "org-test", name: "Atelier" }, fullName: "Decoradora", user: { email: "decoradora@example.invalid" }, supabase: { rpc: async (name, values) => { calls.push([name, values]); return { error: rpcError }; } } };
  const actions = load("src/app/planos/actions.ts", {
    "next/cache": { revalidatePath() {} }, "@/lib/plans": plans,
    "@/lib/subscription": {
      requirePendingWorkspace: async () => { if (unauthorized) redirect("/entrar"); return workspace; },
      readSubscription: async () => ({ paymentStatus }),
      workspaceWhatsapp: (value, planId) => plans.whatsappUrl({ organizationName: value.organization.name, fullName: value.fullName, email: value.user.email, planId }),
    },
  });
  return { actions, calls };
}

test("plan selection and switching invoke only select_subscription_plan", async () => {
  const { actions, calls } = planActionHarness();
  assert.ok((await actions.selectPlan("monthly")).whatsappUrl);
  assert.ok((await actions.selectPlan("annual")).whatsappUrl);
  assert.deepEqual(calls.map(([name]) => name), ["select_subscription_plan", "select_subscription_plan"]);
  assert.equal(calls[0][1].p_plan, "monthly");
  assert.equal(calls[1][1].p_plan, "annual");
  assert.deepEqual(Object.keys(calls[0][1]), ["p_plan"]);
});

test("invalid, unpaid RPC failures and unauthorized selections cannot enable WhatsApp", async () => {
  const invalid = planActionHarness();
  assert.ok((await invalid.actions.selectPlan("invalid")).error);
  assert.equal(invalid.calls.length, 0);
  const failure = planActionHarness({ rpcError: true });
  const result = await failure.actions.selectPlan("quarterly");
  assert.ok(result.error);
  assert.equal(result.whatsappUrl, undefined);
  const unauthorized = planActionHarness({ unauthorized: true });
  await assert.rejects(unauthorized.actions.selectPlan("monthly"), /REDIRECT:\/entrar/);
  assert.equal(unauthorized.calls.length, 0);
  const paid = planActionHarness({ paymentStatus: "paid" });
  assert.ok((await paid.actions.selectPlan("monthly")).error);
  assert.equal(paid.calls.length, 0);
});

test("plans require pending organization; active, blocked and missing organizations retain guards", async () => {
  for (const [organization, path] of [[null, "/onboarding"], [{ status: "active" }, "/dashboard"], [{ status: "blocked" }, "/acesso-bloqueado"]]) {
    const auth = load("src/lib/auth.ts", { "next/navigation": { redirect }, "@/lib/supabase/server": {} });
    const subscription = load("src/lib/subscription.ts", { "next/navigation": { redirect }, "@/lib/plans": {}, "@/lib/auth": { getWorkspace: async () => ({ organization }), workspacePath: auth.workspacePath } });
    await assert.rejects(subscription.requirePendingWorkspace(), error => error.message === `REDIRECT:${path}`);
  }
});

test("payment confirmation requires full administrative authorization and never releases access", async () => {
  const calls = [];
  const actions = load("src/app/daniel/olimbo@@/decpro22/actions.ts", {
    "next/headers": {}, "next/navigation": {}, "next/cache": { revalidatePath() {} }, "@/lib/supabase/server": {}, "@/lib/admin-attempts": {},
    "@/lib/admin": { requireAdmin: async () => ({ supabase: { rpc: async (name, args) => { calls.push([name, args]); return { error: null }; } } }) },
  });
  const form = new FormData();
  form.set("organization_id", "00000000-0000-0000-0000-000000000001");
  assert.ok((await actions.confirmPayment({}, form)).error);
  assert.equal(calls.length, 0);
  form.set("confirm", "yes");
  assert.equal((await actions.confirmPayment({}, form)).success, "Pagamento confirmado.");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "admin_confirm_payment");
  assert.deepEqual(Object.keys(calls[0][1]), ["p_organization_id"]);
  const denied = load("src/app/daniel/olimbo@@/decpro22/actions.ts", {
    "next/headers": {}, "next/navigation": {}, "next/cache": {}, "@/lib/supabase/server": {}, "@/lib/admin-attempts": {},
    "@/lib/admin": { requireAdmin: async () => redirect("/daniel/olimbo@@/decpro22/verificacao") },
  });
  await assert.rejects(denied.confirmPayment({}, form), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/verificacao/);
});

test("subscription restoration and administrative list keep payment separate from access", async () => {
  const plans = load("src/lib/plans.ts", {});
  const subscription = load("src/lib/subscription.ts", { "next/navigation": {}, "@/lib/auth": {}, "@/lib/plans": plans });
  const client = { schema(schema) { assert.equal(schema, "public"); return this; }, from(table) {
    assert.equal(table, "subscriptions");
    return { select(columns) { assert.equal(columns, "plan, payment_status"); return { eq(column, value) {
      assert.equal(column, "organization_id");
      assert.equal(value, "org-test");
      return { maybeSingle: async () => ({ data: { plan: "quarterly", payment_status: "awaiting_payment" }, error: null }) };
    } }; } };
  } };
  const restored = await subscription.readSubscription(client, "org-test");
  assert.equal(restored.plan, "quarterly");
  assert.equal(restored.paymentStatus, "awaiting_payment");
  const parser = load("src/lib/admin-organizations.ts", {});
  const [organization] = parser.parseOrganizations([{ id: "org-test", name: "Atelier", created_at: new Date().toISOString(), status: "pending", subscription_plan: "annual", payment_status: "paid", payment_approved_at: new Date().toISOString() }]);
  assert.equal(organization.subscriptionPlan, "annual");
  assert.equal(organization.paymentStatus, "paid");
  assert.equal(organization.status, "pending");
  assert.ok(organization.paymentApprovedAt);
});

test("missing subscription defaults to awaiting_plan while read errors fail closed", async () => {
  const plans = load("src/lib/plans.ts", {});
  const subscription = load("src/lib/subscription.ts", { "next/navigation": {}, "@/lib/auth": {}, "@/lib/plans": plans });
  const client = error => ({ schema(schema) { assert.equal(schema, "public"); return this; }, from(table) {
    assert.equal(table, "subscriptions");
    return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error }) }) }) };
  } });
  const missing = await subscription.readSubscription(client(null), "org-test");
  assert.equal(missing.plan, null);
  assert.equal(missing.paymentStatus, "awaiting_plan");
  await assert.rejects(subscription.readSubscription(client({ code: "42501" }), "org-test"), /Não foi possível consultar sua assinatura/);
});
