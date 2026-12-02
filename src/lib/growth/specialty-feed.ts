import "server-only";
import { searchPublicProviders } from "./search";
import type { PublicProvider } from "./types";
import type { LandingRegion } from "@/components/landing/catalog";

export type FeedScope = "city" | "state" | "country";
export type SpecialtyFeed = { scope: FeedScope; total: number; rows: PublicProvider[]; more: boolean; unavailable: boolean };

// shortcut: a group with several categories (Foto e Vídeo, Música) pages each
// category side by side, up to 12 rows each; move to one multi-category RPC if
// those groups grow large enough for the uneven pages to matter.
async function fetchScope(ids: string[], city: string, state: string, page: number) {
  const results = await Promise.all(ids.map(category => searchPublicProviders({ q: "", category, city, state, sort: "newest", page })));
  if (results.some(item => !item.result)) return null;
  const seen = new Set<string>(), rows: PublicProvider[] = [];
  for (const row of results.flatMap(item => item.result!.rows)) if (!seen.has(row.id)) { seen.add(row.id); rows.push(row); }
  return { total: results.reduce((sum, item) => sum + item.result!.total, 0), rows, more: results.some(item => page * 12 < item.result!.total) };
}

/** Providers of a specialty. With a region, widens from the city to its state
 *  and then to the whole country when the narrower scope has no profile. */
export async function loadSpecialtyFeed(ids: string[], region: LandingRegion | null, page: number): Promise<SpecialtyFeed> {
  const scopes: [FeedScope, string, string][] = region ? [["city", region.city, region.state], ["state", "", region.state], ["country", "", ""]] : [["country", "", ""]];
  for (const [scope, city, state] of scopes) {
    const data = await fetchScope(ids, city, state, page);
    if (!data) return { scope, total: 0, rows: [], more: false, unavailable: true };
    if (data.total > 0 || scope === "country") return { scope, ...data, unavailable: false };
  }
  return { scope: "country", total: 0, rows: [], more: false, unavailable: false };
}
