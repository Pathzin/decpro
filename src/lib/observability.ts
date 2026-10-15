import "server-only";
export function operationalEvent(code: "request_failed" | "assist_failed" | "rpc_failed" | "job_failed", routeKind: "render" | "route" | "action" | "proxy" | "unknown", durationMs?: number) {
  // Never accept arbitrary error messages, URLs, headers, identities or context.
  console.error(JSON.stringify({ event: code, kind: routeKind, ...(Number.isFinite(durationMs) ? { durationBucket: Math.min(60, Math.max(0, Math.floor(durationMs! / 1000))) } : {}) }));
}
