// Intercept every Supabase request in the isolated audit server, including bytes.
// Never imported by application code. Never forwards a Supabase request remotely.
if (!process.env.DECPRO_AUDIT_API) throw Error('Local publication audit API required');
const original = global.fetch;
global.fetch = async (input, init) => {
  const request = input instanceof Request ? input : null, url = String(request?.url || input);
  if (!/\/(auth|rest|storage)\/v1(?:\/|$)/.test(url)) return original(input, init);
  const headers = new Headers(init?.headers || request?.headers);
  const method = init?.method || request?.method || 'GET';
  const body = init?.body || (request && !['GET', 'HEAD'].includes(method) ? await request.clone().arrayBuffer() : null);
  const bytes = typeof body === 'string' ? null : body instanceof Blob ? Buffer.from(await body.arrayBuffer()) : body ? Buffer.from(body) : null;
  return original(process.env.DECPRO_AUDIT_API + '/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
    url, method, accept: headers.get('accept'), authorization: headers.get('authorization'), body: typeof body === 'string' ? body : null, bytes: bytes?.toString('base64'),
  }) });
};
