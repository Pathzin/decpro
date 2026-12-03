import { brazilianStates } from "@/lib/marketplace/profile-options";

export const publicSorts = [
  ["name", "Nome: A–Z"], ["name_desc", "Nome: Z–A"],
  ["price_asc", "Menor preço informado"], ["price_desc", "Maior preço informado"],
  ["newest", "Mais recentes"],
] as const;
export type PublicSearch = { q: string; category: string; city: string; state: string; sort: string; page: number };
export function publicSearchParams(params: Record<string, unknown>): { query: PublicSearch; error: string | null } {
  let error: string | null = null;
  const text = (key: string, max: number) => {
    const value = params[key];
    if (value === undefined || value === null) return "";
    if (typeof value !== "string" || value.length > max || /[\u0000-\u001f]/.test(value)) { error = "Confira os filtros informados e tente novamente."; return ""; }
    return value.normalize("NFC").trim().replace(/\s+/g, " ");
  };
  const q = text("q", 150), category = text("category", 100) || text("categoria", 100), city = text("city", 100), state = text("state", 2).toUpperCase();
  const sort = text("sort", 20) || "name", rawPage = text("page", 10);
  if (state && !brazilianStates.includes(state)) error = "Selecione uma UF válida.";
  if (!publicSorts.some(([key]) => key === sort)) error = "Selecione uma ordenação válida.";
  if (rawPage && !/^[1-9]\d{0,4}$|^100000$/.test(rawPage)) error = "Informe uma página válida.";
  return { query: { q, category, city, state, sort, page: Number(rawPage) || 1 }, error };
}
export function publicSearchHref(query: PublicSearch, page = query.page) {
  const params = new URLSearchParams();
  for (const key of ["q", "category", "city", "state"] as const) if (query[key]) params.set(key, query[key]);
  if (query.sort !== "name") params.set("sort", query.sort);
  if (page > 1) params.set("page", String(page));
  return "/buscar" + (params.size ? `?${params}` : "");
}
