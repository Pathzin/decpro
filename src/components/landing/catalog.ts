import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import { categoryName, normalizeCategorySearch } from "@/lib/marketplace/category-types";
import snapshot from "./catalog-snapshot.json";
import { categoryVisuals } from "./category-visuals";

// Anonymous SELECT on provider_categories is intentionally restricted. This
// navigation-only snapshot is generated from the existing migrations and tested
// against that catalog. It never supplies professionals, eligibility or counts.
export const landingCatalog = snapshot as MarketplaceCategory[];
export type LandingCity = [city: string, state: string];
export type LandingRegion = { city: string; state: string };

export function findLandingCategories(service: string, categories: MarketplaceCategory[]) {
  const normalized = normalizeCategorySearch(service), active = categories.filter(category => category.active);
  const group = categoryVisuals.find(item => normalizeCategorySearch(item.label) === normalized || item.key === normalized);
  if (group) return active.filter(category => group.ids.includes(category.id));
  const exact = active.filter(category => [category.id, categoryName(category), category.name, category.slug, category.seo_slug, ...category.aliases].some(value => normalizeCategorySearch(value) === normalized));
  if (exact.length) return exact;
  // Category aliases only. Full professional/name search stays in the existing
  // authenticated marketplace; no second provider search engine is introduced.
  return active.filter(category => normalized.length >= 3 && [categoryName(category), category.name, category.slug, ...category.aliases].some(value => normalizeCategorySearch(value).includes(normalized)));
}

export function resolveLandingRegion(value: string, cities: LandingCity[]): LandingRegion | null {
  const normalized = normalizeCategorySearch(value).replace(/\s+/g, " ");
  const withState = normalized.match(/^(.+?)\s*[,|/–-]\s*([a-z]{2})$/);
  const matches = cities.filter(([city, state]) => normalizeCategorySearch(city) === (withState?.[1].trim() || normalized) && (!withState || state.toLowerCase() === withState[2]));
  return matches.length === 1 ? { city: matches[0][0], state: matches[0][1] } : null;
}

export function publicRegionSlug(region: LandingRegion) {
  return normalizeCategorySearch(region.city).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + region.state.toLowerCase();
}

export function landingCategoryHref(key: string, categories: MarketplaceCategory[], region?: LandingRegion | null) {
  const group = categoryVisuals.find(item => item.key === key);
  const matches = group ? categories.filter(category => category.active && group.ids.includes(category.id)) : [];
  if (region && matches.length === 1) return `/${matches[0].seo_slug}/${publicRegionSlug(region)}`;
  const query = new URLSearchParams({ service: group?.label || key });
  if (region) { query.set("city", region.city); query.set("state", region.state); }
  return `/?${query}#${region ? "resultados" : "busca"}`;
}
