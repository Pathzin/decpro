// QA-only local transport. Public provider data and permissions use PostgreSQL.
import { createServer } from 'node:http';
import { fixture, ub, customer } from '../tests/macrophase-fixture.mjs';
import { fixtureResponse, authUser } from './global-performance-fixture.mjs';

export async function landingAuditAPI({ workspaceTables = false, operationalTables = false, publicAssets = new Map() } = {}) {
  const { db, as } = await fixture(), calls = [], failures = [];
  const provider = (await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,public_discovery,public_slug) values($1,'photographer','Pessoa do Teste','Fotografia Publicada','Assis','SP',true,true,'fotografia-publicada') returning id", [ub])).rows[0].id;
  await db.query("insert into provider_profiles(owner_user_id,category_id,professional_name,company_name,city,state,active,public_discovery) values($1,'photographer','Pessoa Privada','Empresa Restrita','Assis','SP',true,false)", [ub]);
  let queue = Promise.resolve(), mode = 'normal';
  async function anonymous(fn) { await db.exec("set role anon;select set_config('request.jwt.claim.sub','',false)"); try { return await fn(); } finally { await db.exec('reset role'); } }
  async function response(input) {
    const url = new URL(input.url), path = url.pathname; let actor, session;
    try { const claims = JSON.parse(Buffer.from((input.authorization || '').split('.')[1], 'base64url')); actor = claims.sub; session = claims.session_id; } catch { /* Public publishable key has no user identity. */ }
    const run = async fn => {
      await db.query("select set_config('request.jwt.claim.session_id',$1,false)", [session || '']);
      try { return await (actor ? as(actor, fn) : anonymous(fn)); }
      finally { await db.exec("select set_config('request.jwt.claim.session_id','',false)"); }
    };
    calls.push({ path, method: input.method, actor: actor || 'anonymous', route: input.route, prefetch: input.prefetch });
    if (path.includes('/auth/v1/')) return actor ? authUser(actor) : { user: null };
    if (path.startsWith('/storage/v1/object/decpro-providers/')) {
      const asset = path.slice('/storage/v1/object/decpro-providers/'.length);
      const allowed = await run(async () => (await db.query('select public.decpro_public_provider_asset($1) as allowed', [asset])).rows[0].allowed);
      if (!allowed || !publicAssets.has(asset)) throw Object.assign(Error('Public asset unavailable'), { code: '42501' });
      return publicAssets.get(asset);
    }
    if (path.includes('/rpc/')) {
      const name = path.split('/').at(-1); if (!/^decpro_[a-z_]+$/.test(name)) throw Error('Invalid RPC');
      if (mode === 'legacy' && name === 'decpro_public_discovery') throw Object.assign(Error('Isolated legacy database'), { code: 'PGRST202' });
      if (mode === 'error' && name === 'decpro_public_local_page') throw Error('Synthetic local transport error');
      const args = Object.entries(JSON.parse(input.body || '{}')); args.forEach(([key]) => { if (!/^p_[a-z_]+$/.test(key)) throw Error('Invalid argument'); });
      return run(async () => (await db.query(`select public.${name}(${args.map(([key], i) => key + '=>$' + (i + 1)).join(',')}) as result`, args.map(([, value]) => value))).rows[0].result);
    }
    const table = path.split('/').at(-1);
    if (['provider_categories', 'client_profiles', 'provider_profiles', 'provider_portfolio', 'provider_service_areas', ...(workspaceTables ? ['organizations', 'organization_members', 'subscriptions', 'profiles', 'decpro_accounts', 'platform_admins','quotes','inventory_items','supplier_catalog_items','client_contracts','contract_payments','contract_history','event_intake_options','provider_category_capabilities','conversations','messages'] : []), ...(operationalTables ? ['event_sites','events','provider_trust_audit','transactions','supplier_requests'] : [])].includes(table)) {
      const select = url.searchParams.get('select') || '*'; if (!/^(\*|[a-z_,]+)$/.test(select)) throw Error('Unsupported select');
      const params = [], clauses = [];
      for (const [key, value] of url.searchParams) {
        if (['select', 'order', 'limit', 'offset'].includes(key)) continue;
        if (!/^[a-z_]+$/.test(key)) throw Error('Unsupported filter');
        if(value==='not.is.null'){clauses.push(key+' is not null');continue;}
        if(value.startsWith('in.(')&&value.endsWith(')')){const values=value.slice(4,-1).split(',');if(values.some(v=>!/^[0-9a-f-]{36}$/i.test(v)))throw Error('Unsupported values');params.push(values);clauses.push(key+'=any($'+params.length+'::uuid[])');continue;}
        if (!value.startsWith('eq.')) throw Error('Unsupported filter');
        params.push(value.slice(3)); clauses.push(key + '=$' + params.length);
      }
      const order = (url.searchParams.get('order') || '').split(',').filter(Boolean).map(part => { const [key, direction] = part.split('.'); if (!/^[a-z_]+$/.test(key)) throw Error('Unsupported order'); return key + (direction === 'desc' ? ' desc' : ' asc'); });
      const rows = (await run(() => db.query(`select ${select} from ${table}${clauses.length ? ' where ' + clauses.join(' and ') : ''}${order.length ? ' order by ' + order.join(',') : ''} limit ${Math.min(1000, Number(url.searchParams.get('limit') || 1000))} offset ${Math.max(0, Math.min(100000, Number(url.searchParams.get('offset') || 0)))}`, params))).rows;
      return input.accept?.includes('vnd.pgrst.object') ? rows[0] || null : rows;
    }
    return fixtureResponse(input);
  }
  const server = createServer(async (req, res) => {
    let raw = ''; for await (const chunk of req) raw += chunk;
    const input = JSON.parse(raw), work = queue.then(() => response(input)); queue = work.catch(() => {});
    res.setHeader('Content-Type', 'application/json');
    try { const result = await work; if (Buffer.isBuffer(result)) { res.setHeader('Content-Type', 'image/webp'); res.end(result); } else res.end(JSON.stringify(result)); }
    catch (error) { failures.push({path:new URL(input.url).pathname,error:error.message,code:error.code});res.statusCode = error.code === '42501' ? 403 : 400; res.end(JSON.stringify({ code: error.code, message: error.message })); }
  });
  return { server, calls, failures, provider, customer, db, as, owner(fn){const work=queue.then(fn);queue=work.catch(()=>{});return work;},setMode(value) { mode = value; }, async close() { server.close(); await queue; await db.close(); } };
}
