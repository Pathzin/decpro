import type { Search } from "@/lib/marketplace/data";

/** Keeps the city, state and price cap when an old portal discovery URL moves to /especialidades. */
export function regionQuery(search: Search) {
  const query = new URLSearchParams();
  for (const key of ["city", "state", "max"]) { const value = search[key]; if (typeof value === "string" && value) query.set(key, value.slice(0, 110)); }
  return query.size ? `?${query}` : "";
}
