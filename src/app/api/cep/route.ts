import { brazilianStates } from "@/lib/marketplace/profile-options";

type ViaCep = { erro?: boolean | string; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";

/** Address for a Brazilian CEP, looked up server-side so the browser only talks to Romam. */
export async function GET(request: Request) {
  const cep = (new URL(request.url).searchParams.get("cep") || "").replace(/\D/g, "");
  const headers = { "Cache-Control": "public, max-age=86400" };
  if (cep.length !== 8) return Response.json(null, { status: 400, headers });
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(4000), next: { revalidate: 86400 } });
    if (!response.ok) return Response.json(null, { status: 502, headers: { "Cache-Control": "no-store" } });
    const data = await response.json() as ViaCep;
    const state = text(data.uf, 2).toUpperCase();
    if (data.erro || !brazilianStates.includes(state)) return Response.json(null, { status: 404, headers });
    return Response.json({ street: text(data.logradouro, 150), district: text(data.bairro, 80), city: text(data.localidade, 100), state }, { headers });
  } catch {
    return Response.json(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
