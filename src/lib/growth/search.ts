import "server-only";
import { anonymousClient } from "@/lib/public-data";
import type { PublicProvider } from "./types";
import type { PublicSearch } from "./search-params";

export type PublicSearchResult = { total: number; rows: PublicProvider[] };
type SearchResponse = { result: PublicSearchResult | null; enhanced: boolean; error: string | null };
export async function searchPublicProviders(query: PublicSearch): Promise<SearchResponse> {
  const args = { p_search: query.q, p_category: query.category, p_city: query.city, p_state: query.state, p_page: query.page };
  try {
    const client = anonymousClient();
    let { data, error } = await client.rpc("decpro_public_discovery", { ...args, p_sort: query.sort });
    const missing = error && ["PGRST202", "42883"].includes(error.code);
    let enhanced = true;
    // Older databases remain usable, without dropping an unsupported ordering
    // or pretending that name-only legacy search supports service text.
    if (missing) {
      enhanced = false;
      if (query.sort !== "name") return { result: null, enhanced, error: "Esta ordenação está temporariamente indisponível. Tente ordenar por nome." };
      ({ data, error } = await client.rpc("decpro_public_search", args));
    }
    if (error || !data || !Number.isSafeInteger(data.total) || data.total < 0 || !Array.isArray(data.rows) || data.rows.length > 12 || data.rows.some((row: PublicProvider | null) => !row || typeof row.id !== "string" || typeof row.slug !== "string" || !row.trust)) {
      return { result: null, enhanced, error: "Consulta indisponível. Tente novamente em instantes." };
    }
    return { result: { total: data.total, rows: data.rows }, enhanced, error: null };
  } catch {
    return { result: null, enhanced: false, error: "Consulta indisponível. Tente novamente em instantes." };
  }
}
