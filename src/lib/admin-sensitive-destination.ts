// Only existing sensitive pages may be a return destination. Rebuild the query
// from known filters; never pass an arbitrary form/URL value to redirect().
export function sensitiveDestination(value: unknown): string {
  const fallback = "/daniel/olimbo@@/decpro22/clientes";
  if (typeof value !== "string" || value.length > 1500 || !value.startsWith("/") || /[\\\u0000-\u0020]/.test(value)) return fallback;
  let url: URL;
  try { url = new URL(value, "https://admin.internal"); } catch { return fallback; }
  if (url.origin !== "https://admin.internal") return fallback;
  const filters: Record<string, string[]> = {
    "/daniel/olimbo@@/decpro22/clientes": ["tab", "q", "page"],
    "/daniel/olimbo@@/decpro22/privacidade": ["page"],
    "/daniel/olimbo@@/decpro22/verificacoes": ["status", "page", "audit_page"],
  };
  const keys = filters[url.pathname] || (/^\/daniel\/olimbo@@\/decpro22\/clientes\/documento\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.pathname) ? ["kind"] : null);
  if (!keys) return fallback;
  const query = new URLSearchParams();
  for (const key of keys) {
    const item = url.searchParams.get(key);
    if (!item || item.length > 100) continue;
    if ((key === "page" || key === "audit_page") && !/^[1-9]\d{0,4}$|^100000$/.test(item)) continue;
    if (key === "tab" && !["users", "collaborators"].includes(item)) continue;
    if (key === "kind" && !["user", "organization"].includes(item)) continue;
    query.set(key, item);
  }
  return url.pathname + (query.size ? `?${query}` : "");
}
