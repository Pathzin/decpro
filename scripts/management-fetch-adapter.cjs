/* eslint-disable @typescript-eslint/no-require-imports -- QA preload only. */
// Never call a live AI provider from this audit, even if local credentials exist.
require('./global-fetch-adapter.cjs');
const transport = global.fetch;
global.fetch = async (input, init) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  if (url.hostname === 'api.openai.com') return new Response('Isolated QA provider unavailable', { status: 503 });
  return transport(input, init);
};
