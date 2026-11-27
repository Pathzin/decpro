import {readFileSync} from './source-files.mjs';
// Read-only route checks and responsive previews of the real components.
// Fixtures are test-only and never written to the running application.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderMarketplacePreview } from '../tests/marketplace.test.mjs';

const origin = process.env.AUDIT_ORIGIN || 'http://127.0.0.1:3100';
for (const path of ['/cliente', '/cliente/decoradoras', '/cliente/fotografos', '/cliente/filmmakers', '/cliente/floriculturas', '/cliente/lugares', '/cliente/configuracoes', '/cliente/gastos', '/cliente/favoritos', '/cliente/conversas', '/conversas', '/perfil-publico', '/profissional', '/daniel/olimbo@@/decpro22/providers', '/daniel/olimbo@@/decpro22/marketplace', '/daniel/olimbo@@/decpro22/categorias']) {
  const response = await fetch(origin + path, { redirect: 'manual' });
  if (![303, 307, 308].includes(response.status) || !response.headers.get('location')?.includes(path.startsWith('/daniel/olimbo@@/decpro22') ? '/daniel/olimbo@@/decpro22/entrar' : '/entrar')) throw new Error(`Missing unauthenticated redirect: ${path}`);
}
const home = await (await fetch(origin)).text();
const fonts = home.match(/<html[^>]*class="([^"]+)"/)?.[1] || '';
const links = [...home.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)].map(m => m[0]).join('');
const globals = [];
const css = readFileSync(new URL('../src/components/marketplace/portal.module.css', import.meta.url), 'utf8')
  .replace(/:global\(([^)]+)\)/g, (_, value) => { globals.push(value); return `GLOBAL${globals.length - 1}`; })
  .replace(/\.([a-zA-Z_][\w-]*)/g, '.market_$1').replace(/GLOBAL(\d+)/g, (_, index) => globals[Number(index)]);
const directory = mkdtempSync(join(tmpdir(), 'decpro-marketplace-ui-'));
const kinds = ['listing', 'profile', 'chat', 'expenses'];
const server = createServer(async (req, res) => {
  if (kinds.includes(req.url.slice(1))) {
    const markup = renderMarketplacePreview(req.url.slice(1));
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><html class="${fonts}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${links}<style>${css}</style></head><body>${markup}</body></html>`);
  } else {
    try { const response = await fetch(origin + req.url); res.statusCode = response.status; res.setHeader('Content-Type', response.headers.get('content-type') || 'application/octet-stream'); res.end(Buffer.from(await response.arrayBuffer())); }
    catch { res.statusCode = 502; res.end(); }
  }
});
await new Promise(resolve => server.listen(3102, '127.0.0.1', resolve));
const chrome = spawn(process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=9231', `--user-data-dir=${directory}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  let pages;
  for (let n = 0; n < 40; n++) { try { pages = await (await fetch('http://127.0.0.1:9231/json')).json(); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0; const pending = new Map();
  socket.onmessage = event => { const m = JSON.parse(event.data); if (m.id) { const request = pending.get(m.id); pending.delete(m.id); if (m.error) request.reject(new Error(m.error.message)); else request.resolve(m.result); } };
  function command(method, params = {}) { return new Promise((resolve, reject) => { const request = ++id; pending.set(request, { resolve, reject }); socket.send(JSON.stringify({ id: request, method, params })); }); }
  await command('Page.enable');
  const results = [];
  for (const kind of kinds) for (const width of [1440, 1280, 1024, 768, 390]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 700 });
    await command('Page.navigate', { url: `http://127.0.0.1:3102/${kind}` });
    await new Promise(r => setTimeout(r, 350));
    const result = await command('Runtime.evaluate', { expression: `(async()=>{await document.fonts.ready;return {width:innerWidth,scroll:document.documentElement.scrollWidth,sidebar:getComputedStyle(document.querySelector('.market_sidebar')).display,menu:getComputedStyle(document.querySelector('.market_mobile')).display,titleFont:document.querySelector('h1')?getComputedStyle(document.querySelector('h1')).fontFamily:null,interfaceFont:getComputedStyle(document.querySelector('.market_shell')).fontFamily,grid:document.querySelector('.market_grid')?getComputedStyle(document.querySelector('.market_grid')).gridTemplateColumns:null};})()`, awaitPromise: true, returnByValue: true });
    results.push({ kind, ...result.result.value });
    if (result.result.value.scroll > width) throw new Error(`Horizontal overflow: ${kind} at ${width}`);
    if (width === 1440 || width === 390) { const screenshot = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); writeFileSync(join(directory, `${kind}-${width}.png`), Buffer.from(screenshot.data, 'base64')); }
    if (width === 390) { await command('Runtime.evaluate', { expression: `document.querySelector('.market_mobile').open=true` }); const opened = await command('Runtime.evaluate', { expression: 'document.documentElement.scrollWidth', returnByValue: true }); if (opened.result.value > width) throw new Error(`Drawer overflow: ${kind}`); }
  }
  console.log(JSON.stringify({ viewports: results, screenshots: directory }, null, 2));
} finally { socket?.close(); chrome.kill(); server.close(); }
