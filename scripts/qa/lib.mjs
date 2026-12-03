// Shared helpers for the QA seed and reset. Test project only: never point these at production.
import { readFileSync, existsSync, appendFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

export const QA_DOMAIN = '@qa.test';

// Same .env parsing as scripts/audit-remote.mjs, plus the `\$` escape Next expands.
export function loadEnv(files = ['.env.local', '.env.qa']) {
  const env = { ...process.env };
  for (const file of files) if (existsSync(file)) for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !env[match[1]]) env[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '').replace(/\\\$/g, '$');
  }
  return env;
}

export function qaEnv() {
  const env = loadEnv();
  for (const name of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) if (!env[name]) throw new Error(`${name} ausente no .env.local`);
  if (/supabase\.co/.test(env.NEXT_PUBLIC_SUPABASE_URL) && env.DECPRO_ENV === 'production') throw new Error('Recusado: DECPRO_ENV=production.');
  if (!env.QA_PASSWORD) {
    // Generated once and kept only in the git-ignored .env.qa.
    env.QA_PASSWORD = randomBytes(18).toString('base64url');
    appendFileSync('.env.qa', `QA_PASSWORD=${env.QA_PASSWORD}\n`, { mode: 0o600 });
  }
  return env;
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const serviceClient = env => createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, options);

export async function signIn(env, email) {
  const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, options);
  const { data, error } = await client.auth.signInWithPassword({ email, password: env.QA_PASSWORD });
  if (error || !data.session) throw new Error(`login ${email}: ${error?.code || error?.message}`);
  client.userId = data.user.id;
  return client;
}

export async function call(client, name, args = {}) {
  const { data, error } = await client.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.code || ''} ${error.message}`);
  return data;
}

/** SQL literal for values the scripts build themselves (ids, e-mails); never for untrusted input. */
export const lit = value => value === null || value === undefined ? 'null' : `'${String(value).replace(/'/g, "''")}'`;

/** Runs SQL through psql with SUPABASE_DB_URL (the service role has no table grants) and returns rows as JSON. */
export function sql(env, query) {
  if (!env.SUPABASE_DB_URL) throw new Error('SUPABASE_DB_URL ausente no .env.local');
  const wrapped = /^\s*select/i.test(query) ? `select coalesce(json_agg(t),'[]'::json) from (${query}) t` : query;
  const run = spawnSync('psql', [env.SUPABASE_DB_URL, '-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1', '-c', wrapped], { encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`psql: ${(run.stderr || '').replace(/postgres(ql)?:\/\/\S+/g, '<url>').trim()}`);
  return /^\s*select/i.test(query) ? JSON.parse(run.stdout.trim() || '[]') : run.stdout.trim();
}

export async function qaUsers(admin) {
  const users = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`listUsers: ${error.message}`);
    users.push(...data.users.filter(user => user.email?.toLowerCase().endsWith(QA_DOMAIN)));
    if (data.users.length < 200) return users;
  }
}

/** Valid CNPJ from a numeric seed, so create_organization accepts it. */
export function cnpj(seed) {
  const base = String(10000000 + seed * 7919).slice(-8) + '0001';
  const digit = digits => { const weights = Array.from({ length: digits.length }, (_, i) => (digits.length - i - 1) % 8 + 2); const r = weights.reduce((s, w, i) => s + Number(digits[i]) * w, 0) % 11; return r < 2 ? 0 : 11 - r; };
  const first = base + digit(base);
  return first + digit(first);
}
