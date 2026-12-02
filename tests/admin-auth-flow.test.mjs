import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import bcrypt from 'bcryptjs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const nativeRequire = createRequire(import.meta.url);
function load(file, deps, env = {}, clock = Date) {
  const exports = {};
  const source = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, Buffer, Date: clock, URL, URLSearchParams, process: { env }, require(name) {
    if (name in deps) return deps[name];
    if (name === 'server-only') return {};
    if (name === '@/lib/admin-path') return load('src/lib/admin-path.ts', {});
    if (name === '@/lib/plans') return load('src/lib/plans.ts', {});
    if (name.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => String(key) });
    return nativeRequire(name);
  } });
  return exports;
}
const redirect = path => { throw Error('REDIRECT:' + path); };
const destination = load('src/lib/admin-sensitive-destination.ts', {});
const form = values => { const result = new FormData(); for (const [key, value] of Object.entries(values)) result.set(key, value); return result; };
const envFixture = { ADMIN_CHALLENGE_SECRET: 'local-test-integrity-secret-with-at-least-32-bytes', ADMIN_SECURITY_QUESTION: 'Pergunta de teste', ADMIN_SECURITY_ANSWER_HASH: bcrypt.hashSync('fixture-answer', 4), ADMIN_SENSITIVE_DATA_HASH: bcrypt.hashSync('fixture-sensitive', 4), NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.invalid', SUPABASE_SERVICE_ROLE_KEY: 'local-test-only' };
function harness(options = {}) {
  let user = options.oldSession ? 'admin' : null, sessionId = 'old-session', base = false, sensitive = false, now = Date.now();
  const jar = new Map(), events = [], env = { ...envFixture, ...options.env };
  const clock = class extends Date { static now() { return now; } };
  const cookieStore = { get: name => jar.has(name) ? { value: jar.get(name) } : undefined, delete: name => { events.push('delete:' + name); jar.delete(name); }, set: (name, value, attrs) => { events.push('set:' + name); jar.set(name, value); assert.equal(attrs.httpOnly, true); assert.equal(attrs.sameSite, 'lax'); assert.equal(attrs.maxAge, 600); } };
  const supabase = {
    schema: () => supabase,
    from: () => { const query = { select: () => query, eq: () => query, setHeader: () => query, maybeSingle: async () => ({ data: options.nonAdmin ? null : { user_id: user, is_admin: true }, error: null }) }; return query; },
    auth: {
      signInWithPassword: async () => { events.push('password-login'); if (options.invalid) return { data: {}, error: true }; user = 'admin'; sessionId = 'fresh-session'; return { data: { user: { id: user }, session: { access_token: 'local-test-token' } }, error: null }; },
      getClaims: async () => ({ data: { claims: { sub: options.badClaims ? 'other' : user, session_id: sessionId } }, error: null }),
      signOut: async () => { events.push('signout'); user = null; return { error: null }; },
    },
    rpc: async name => {
      events.push(name);
      if (name === 'decpro_revoke_admin_challenge') { base = false; return { error: null }; }
      return { data: name === 'decpro_has_sensitive_challenge' ? base && sensitive : name === 'decpro_has_admin_challenge' ? base : true, error: options.rpcError || null };
    },
  };
  const deps = {
    'next/headers': { cookies: async () => cookieStore }, 'next/navigation': { redirect }, 'next/cache': { revalidatePath() {} },
    '@/lib/auth': { requireIdentity: async path => { if (!user) redirect(path); return { user: { id: user }, supabase }; } },
    '@/lib/supabase/server': { createClient: async () => supabase },
    '@/lib/admin-sensitive-destination': destination,
    '@/lib/admin-attempts': { takeChallengeAttempt: async () => !options.limited },
    '@supabase/supabase-js': { createClient: () => ({ rpc: async (name, args) => {
      assert.equal(args.p_user_id, user); assert.equal(args.p_session_id, sessionId);
      events.push(name);
      if (options.issueError) return { error: true };
      if (name === 'decpro_issue_admin_challenge') { assert.equal(args.p_ttl, 600); base = true; }
      if (name === 'decpro_issue_sensitive_challenge') sensitive = true;
      return { error: null };
    } }) },
  };
  const admin = load('src/lib/admin.ts', deps, env, clock); deps['@/lib/admin'] = admin;
  deps['@/lib/admin-challenge'] = load('src/lib/admin-challenge.ts', deps, env, clock);
  const actions = load('src/app/daniel/olimbo@@/decpro22/actions.ts', deps, env, clock);
  const sensitiveGuard = load('src/lib/admin-sensitive.ts', deps, env, clock); deps['@/lib/admin-sensitive'] = sensitiveGuard;
  const sensitiveActions = load('src/app/daniel/olimbo@@/decpro22/sensitive-actions.ts', deps, env, clock);
  deps['@/app/daniel/olimbo@@/decpro22/actions'] = actions;
  deps['@/app/daniel/olimbo@@/decpro22/sensitive-actions'] = sensitiveActions;
  deps['@/app/auth/actions'] = { logout() {} };
  deps['@/components/auth-shell'] = { AuthShell: ({ title, children }) => React.createElement('main', null, React.createElement('h1', null, title), children), AuthLink: ({ children, ...props }) => React.createElement('a', props, children) };
  deps['@/components/credentials-form'] = { CredentialsForm: () => React.createElement('form', null, React.createElement('input', { name: 'email', type: 'email' }), React.createElement('input', { name: 'password', type: 'password' })) };
  deps['@/components/action-form'] = { ActionForm: ({ children }) => React.createElement('form', null, children) };
  deps['@/components/session-boundary'] = { SessionBoundary: ({ children }) => children };
  deps['@/components/password-input'] = { PasswordInput: props => React.createElement('input', { ...props, type: 'password' }) };
  const page = path => load(path, deps, env, clock).default;
  const login = () => actions.adminLogin({}, form({ email: 'admin@example.test', password: 'fixture-password' }));
  const question = (answer = 'fixture-answer') => actions.verifyAdmin({}, form({ answer }));
  const grant = async () => { await assert.rejects(login(), /^Error: REDIRECT:\/daniel\/olimbo@@\/decpro22\/verificacao$/); await assert.rejects(question(), /^Error: REDIRECT:\/daniel\/olimbo@@\/decpro22$/); };
  return { admin, actions, sensitiveGuard, sensitiveActions, jar, events, page, login, question, grant, advance: ms => { now += ms; }, expireSensitive: () => { sensitive = false; }, changeSession: () => { sessionId = 'another-session'; }, setCookie: (name, value) => jar.set(name, value), get authorized() { return base && sensitive; }, deps, env };
}

test('case 1: logged-out login renders credentials without any authentication side effect', async () => {
  const h = harness();
  const html = renderToStaticMarkup(await h.page('src/app/daniel/olimbo@@/decpro22/entrar/page.tsx')({ searchParams: Promise.resolve({}) }));
  assert.match(html, /name="email"/); assert.match(html, /name="password"/); assert.doesNotMatch(html, /Pergunta/); assert.equal(h.events.length, 0);
});
test('case 2: logged-out verification redirects to login', async () => { await assert.rejects(harness().page('src/app/daniel/olimbo@@/decpro22/verificacao/page.tsx')(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/entrar$/); });
test('platform admin guard requires Auth identity and verified claims to agree', async () => {
  const consistent = harness({ oldSession: true });
  assert.equal((await consistent.admin.requirePlatformAdmin()).user.id, 'admin');
  const inconsistent = harness({ oldSession: true, badClaims: true });
  await assert.rejects(inconsistent.admin.requirePlatformAdmin(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/entrar$/);
});
test('case 3: invalid password grants neither a login receipt nor authorization', async () => { const h = harness({ invalid: true }); assert.equal((await h.login()).error, 'Usuário ou senha incorretos.'); assert.equal(h.jar.size, 0); });
test('case 4: a non-admin password login is refused before issuing either challenge', async () => { const h = harness({ nonAdmin: true }); assert.match((await h.login()).error, /não autorizado/); assert.equal(h.jar.size, 0); assert.ok(h.events.includes('signout')); });
test('case 5: verified fresh admin login goes to the question without authorizing the panel', async () => { const h = harness(); await assert.rejects(h.login(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/verificacao$/); assert.ok(await h.admin.hasAdminLogin('admin', 'fresh-session')); assert.equal(await h.admin.hasAdminChallenge('admin', 'fresh-session'), false); await assert.rejects(h.admin.requireAdmin(), /verificacao/); });
test('case 6: wrong security answer stays at barrier 2 and cannot issue authorization', async () => { const h = harness(); await assert.rejects(h.login(), /verificacao/); assert.equal((await h.question('incorrect')).error, 'Resposta incorreta.'); assert.ok(h.jar.has(h.admin.ADMIN_LOGIN_COOKIE)); assert.equal(h.events.includes('decpro_issue_admin_challenge'), false); });
test('case 7: the correct answer issues the browser and database admin grants and consumes the receipt', async () => { const h = harness(); await h.grant(); assert.ok(await h.admin.requireAdmin()); assert.equal(h.jar.has(h.admin.ADMIN_LOGIN_COOKIE), false); assert.equal(h.events.includes('decpro_issue_sensitive_challenge'), false); });
test('case 8: normal admin data needs no sensitive hash or grant', async () => { const h = harness({ env: { ADMIN_SENSITIVE_DATA_HASH: '' } }); await h.grant(); const data = load('src/lib/admin-data.ts', { ...h.deps, react: { cache: fn => fn }, '@/lib/admin-organizations': {} }, h.env); await data.adminRpc('decpro_admin_metrics'); assert.equal(h.events.includes('decpro_has_sensitive_challenge'), false); });
test('case 9: existing sensitive areas prompt on their separate page and preserve the destination', async () => { const h = harness(); await h.grant(); for (const path of ['/daniel/olimbo@@/decpro22/clientes?tab=users&page=2', '/daniel/olimbo@@/decpro22/privacidade?page=2', '/daniel/olimbo@@/decpro22/verificacoes?status=pending']) { await assert.rejects(h.sensitiveGuard.requireSensitiveAdmin(path), error => error.message === 'REDIRECT:/daniel/olimbo@@/decpro22/clientes/verificacao?next=' + encodeURIComponent(path)); } const html = renderToStaticMarkup(await h.page('src/app/daniel/olimbo@@/decpro22/(panel)/clientes/verificacao/page.tsx')({ searchParams: Promise.resolve({ next: '/daniel/olimbo@@/decpro22/privacidade' }) })); assert.match(html, /Acesso protegido/); assert.match(html, /Senha de acesso/); assert.doesNotMatch(html, /Pergunta de teste/); });
test('case 10: wrong sensitive password does not issue a sensitive grant', async () => { const h = harness(); await h.grant(); assert.equal((await h.sensitiveActions.verifySensitiveAdmin({}, form({ answer: 'incorrect' }))).error, 'Senha de acesso incorreta.'); assert.equal(h.authorized, false); });
test('case 11: sensitive password grants access and returns to the original permitted page', async () => { const h = harness(); await h.grant(); const next = '/daniel/olimbo@@/decpro22/privacidade?page=3'; await assert.rejects(h.sensitiveActions.verifySensitiveAdmin({}, form({ answer: 'fixture-sensitive', next })), error => error.message === 'REDIRECT:' + next); assert.ok(h.authorized); await h.sensitiveGuard.requireSensitiveAdmin(next); });
test('case 12: expired sensitive grant prompts again without revoking valid base access', async () => { const h = harness(); await h.grant(); await assert.rejects(h.sensitiveActions.verifySensitiveAdmin({}, form({ answer: 'fixture-sensitive' })), /REDIRECT/); h.expireSensitive(); await assert.rejects(h.sensitiveGuard.requireSensitiveAdmin(), /clientes\/verificacao/); await h.admin.requireAdmin(); });
test('case 13: logout removes both cookies, revokes base permission and signs out', async () => { const h = harness(); await h.grant(); await assert.rejects(h.sensitiveActions.verifySensitiveAdmin({}, form({ answer: 'fixture-sensitive' })), /REDIRECT/); const logout = load('src/app/auth/actions.ts', { ...h.deps, '@/lib/organization-input': {}, '@/lib/marketplace/account': {}, '@/lib/landing-destination': {}, '@/lib/registration-access': {}, '@/lib/registration-fields': {}, '@/lib/legal': {} }, h.env).logout; await assert.rejects(logout(), /REDIRECT:\/entrar$/); assert.equal(h.jar.size, 0); assert.equal(h.authorized, false); await assert.rejects(h.admin.requireAdmin(), /entrar/); await assert.rejects(h.sensitiveGuard.requireSensitiveAdmin(), /entrar/); });
test('case 14: old Supabase session never skips the explicit login form or directly answers the question', async () => { const h = harness({ oldSession: true }); const html = renderToStaticMarkup(await h.page('src/app/daniel/olimbo@@/decpro22/entrar/page.tsx')({ searchParams: Promise.resolve({}) })); assert.match(html, /name="email"/); assert.equal(h.events.length, 0); await assert.rejects(h.page('src/app/daniel/olimbo@@/decpro22/verificacao/page.tsx')(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/entrar$/); await assert.rejects(h.question(), /REDIRECT:\/daniel\/olimbo@@\/decpro22\/entrar$/); assert.equal(h.events.includes('decpro_issue_admin_challenge'), false); });

test('login receipt rejects forgery, other user/session, expiration and substitution for admin authorization', async () => { const h = harness(); const token = h.admin.createAdminLoginToken('admin', 'fresh-session'); h.setCookie(h.admin.ADMIN_LOGIN_COOKIE, token); assert.ok(await h.admin.hasAdminLogin('admin', 'fresh-session')); assert.equal(await h.admin.hasAdminLogin('other', 'fresh-session'), false); assert.equal(await h.admin.hasAdminLogin('admin', 'other'), false); h.setCookie(h.admin.ADMIN_COOKIE, token); assert.equal(await h.admin.hasAdminChallenge('admin', 'fresh-session'), false); h.setCookie(h.admin.ADMIN_LOGIN_COOKIE, h.admin.createChallengeToken('admin', 'fresh-session')); assert.equal(await h.admin.hasAdminLogin('admin', 'fresh-session'), false); h.setCookie(h.admin.ADMIN_LOGIN_COOKIE, token.slice(0, -2) + 'xx'); assert.equal(await h.admin.hasAdminLogin('admin', 'fresh-session'), false); h.setCookie(h.admin.ADMIN_LOGIN_COOKIE, token); h.advance(600001); assert.equal(await h.admin.hasAdminLogin('admin', 'fresh-session'), false); });
test('old authorized admin may visit verification without repeating the question; login still always shows the form', async () => { const h = harness(); await h.grant(); await assert.rejects(h.page('src/app/daniel/olimbo@@/decpro22/verificacao/page.tsx')(), /REDIRECT:\/daniel\/olimbo@@\/decpro22$/); const html = renderToStaticMarkup(await h.page('src/app/daniel/olimbo@@/decpro22/entrar/page.tsx')({ searchParams: Promise.resolve({}) })); assert.match(html, /name="email"/); await h.admin.requireAdmin(); });
test('rate limits, issuer errors, missing config and changed sessions fail closed at the correct stage', async () => {
  for (const options of [{ limited: true }, { issueError: true }, { env: { ADMIN_SECURITY_ANSWER_HASH: '' } }]) { const h = harness(options); await assert.rejects(h.login(), /verificacao/); assert.ok((await h.question()).error); assert.equal(h.jar.has(h.admin.ADMIN_COOKIE), false); }
  const h = harness({ badClaims: true }); assert.ok((await h.login()).error); assert.equal(h.jar.size, 0);
  const changed = harness(); await assert.rejects(changed.login(), /verificacao/); changed.changeSession(); await assert.rejects(changed.question(), /entrar/);
  const sensitive = harness({ env: { ADMIN_SENSITIVE_DATA_HASH: '' } }); await sensitive.grant(); assert.match((await sensitive.sensitiveActions.verifySensitiveAdmin({}, form({ answer: 'fixture-sensitive' }))).error, /sensível ainda não foi configurada/);
});
test('return destination rejects external, encoded, protocol-relative and unrelated routes', () => {
  for (const value of ['https://outside.invalid', '//outside.invalid', '/\\outside.invalid', '/daniel/olimbo@@/decpro22/entrar', '/daniel/olimbo@@/decpro22/clientes/verificacao', '/cliente', '/%2f%2foutside.invalid', '/daniel/olimbo@@/decpro22/clientes%2f..%2fentrar', '/daniel/olimbo@@/decpro22/privacidade\n', null]) assert.equal(destination.sensitiveDestination(value), '/daniel/olimbo@@/decpro22/clientes');
  assert.equal(destination.sensitiveDestination('/daniel/olimbo@@/decpro22/clientes?tab=users&next=https://outside.invalid#x'), '/daniel/olimbo@@/decpro22/clientes?tab=users');
  assert.equal(destination.sensitiveDestination('/daniel/olimbo@@/decpro22/clientes/documento/10000000-0000-4000-8000-000000000001?kind=user'), '/daniel/olimbo@@/decpro22/clientes/documento/10000000-0000-4000-8000-000000000001?kind=user');
});
