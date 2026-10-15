import { requireIdentity } from "@/lib/auth";
export async function GET(request: Request) {
  const { supabase } = await requireIdentity();
  const params = new URL(request.url).searchParams, kind = params.get("kind") || "account";
  const page = Math.max(1, Math.min(100000, Math.floor(Number(params.get("page"))) || 1));
  if (!["account", "messages", "contracts", "reviews"].includes(kind)) return new Response(null, { status: 400 });
  const { data, error } = await supabase.rpc("decpro_privacy_export", { p_kind: kind, p_page: page }).abortSignal(AbortSignal.timeout(8000));
  if (error) return Response.json({ error: "Exportação indisponível." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="decpro-${kind}-${page}.json"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
