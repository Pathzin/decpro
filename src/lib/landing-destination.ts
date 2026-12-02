// Only existing client destinations can be resumed after login. Never accept an
// external URL, protocol-relative path, backslash or nested login redirect.
const pages = new Set(["/cliente", "/cliente/explorar", "/cliente/favoritos", "/cliente/comparar", "/cliente/conversas", "/cliente/propostas", "/cliente/gastos", "/cliente/planejamento", "/cliente/sites"]);
export function landingDestination(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1500 || /[\\\x00-\x20]/.test(value)) return null;
  try {
    const url = new URL(value, "https://decpro.invalid");
    if (!value.startsWith("/") || url.origin !== "https://decpro.invalid" || !(pages.has(url.pathname) || /^\/cliente\/explorar\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(url.pathname) || /^\/cliente\/profissionais\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:\/solicitar-orcamento)?$/i.test(url.pathname))) return null;
    return url.pathname + url.search;
  } catch { return null; }
}
export function landingAccess(path: string) {
  // Public specialty pages need no login.
  if (/^\/especialidades(?:\/[a-z0-9-]+)?(?:\?|$)/.test(path)) return path;
  const destination = landingDestination(path);
  return destination ? `/entrar?next=${encodeURIComponent(destination)}` : "/entrar";
}
