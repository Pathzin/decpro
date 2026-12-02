export function contentSecurityPolicy(nonce: string, supabaseUrl: string | undefined, development: boolean) {
  let backend = "";
  let realtime = "";
  try {
    const url = new URL(supabaseUrl || "");
    if (url.protocol === "https:" || (development && url.protocol === "http:")) {
      backend = url.origin;
      realtime = url.origin.replace(/^http/, "ws");
    }
  } catch { /* Invalid configuration must not expand the allowed origins. */ }
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    // React uses style attributes for event photos, palettes and progress.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${backend}`.trim(),
    "font-src 'self'", `connect-src 'self' ${backend} ${realtime}${development ? " ws://localhost:*" : ""}`.trim(),
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
}
