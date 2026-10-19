import { createClient } from "@/lib/supabase/server";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams, name = params.get("name") || "";
  if (name.length < 2 || name.length > 150) return Response.json({ available: null }, { status: 400 });
  const id = (key: string) => /^[0-9a-f-]{36}$/i.test(params.get(key) || "") ? params.get(key) : null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("decpro_company_name_available", { p_name: name, p_organization: id("organization"), p_provider: id("provider") });
  return Response.json({ available: error ? null : data }, { headers: { "Cache-Control": "private, no-store" } });
}
