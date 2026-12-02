import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import { categoryName, normalizeCategorySearch } from "@/lib/marketplace/category-types";
import { categoryVisuals } from "./category-visuals";

export type LandingCity = [city: string, state: string];
export type LandingRegion = { city: string; state: string };

export function findLandingCategories(service: string, categories: MarketplaceCategory[]) {
  const normalized = normalizeCategorySearch(service), active = categories.filter(category => category.active);
  const exact = active.filter(category => [category.id, categoryName(category), category.name, category.slug, category.seo_slug, ...category.aliases].some(value => normalizeCategorySearch(value) === normalized));
  if (exact.length) return exact;
  const group = categoryVisuals.find(item => normalizeCategorySearch(item.label) === normalized || item.key === normalized);
  if (group) return active.filter(category => group.ids.includes(category.id));
  // Resolve category aliases here; names use the guarded public search RPC.
  return active.filter(category => normalized.length >= 3 && [categoryName(category), category.name, category.slug, ...category.aliases].some(value => normalizeCategorySearch(value).includes(normalized)));
}

export function resolveLandingRegion(value: string, cities: LandingCity[]): LandingRegion | null {
  const normalized = normalizeCategorySearch(value).replace(/\s+/g, " ");
  const withState = normalized.match(/^(.+?)\s*[,|/–-]\s*([a-z]{2})$/);
  const matches = cities.filter(([city, state]) => normalizeCategorySearch(city) === (withState?.[1].trim() || normalized) && (!withState || state.toLowerCase() === withState[2]));
  return matches.length === 1 ? { city: matches[0][0], state: matches[0][1] } : null;
}

/** City suggestions: names that start with the typed text first, then names
 *  with a later word starting with it ("leverger" finds "Santo Antônio de
 *  Leverger"). Accents, case, hyphens, apostrophes and a trailing "- UF" or
 *  ", UF" are ignored. */
export function suggestLandingCities(value: string, cities: LandingCity[], limit = 10): LandingCity[] {
  const flat = (text: string) => normalizeCategorySearch(text).replace(/['’]/g, "").replace(/[-–,|/]/g, " ").replace(/\s+/g, " ").trim();
  const query = flat(value);
  if (query.length < 2) return [];
  const first: LandingCity[] = [], rest: LandingCity[] = [];
  for (const city of cities) {
    const text = `${flat(city[0])} ${city[1].toLowerCase()}`;
    if (text.startsWith(query)) first.push(city);
    else if (rest.length < limit && text.includes(` ${query}`)) rest.push(city);
    if (first.length >= limit) break;
  }
  return [...first, ...rest].slice(0, limit);
}

export function publicRegionSlug(region: LandingRegion) {
  return normalizeCategorySearch(region.city).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + region.state.toLowerCase();
}

/** Home specialty tiles open the specialty feed, filtered by the region when
 *  one is known. Groups without an active category fall back to the search. */
export function landingCategoryHref(key: string, categories: MarketplaceCategory[], region?: LandingRegion | null) {
  const group = categoryVisuals.find(item => item.key === key);
  if (!group || !categories.some(category => category.active && group.ids.includes(category.id))) return `/?${new URLSearchParams({ service: group?.label || key })}#busca`;
  return `/especialidades/${key}${region ? `?${new URLSearchParams({ city: region.city, state: region.state })}` : ""}`;
}
