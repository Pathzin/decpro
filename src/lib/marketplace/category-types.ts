export type MarketplaceCategory = {
  id: string;
  name: string;
  display_name: string | null;
  slug: string;
  seo_slug: string;
  aliases: string[];
  icon: string;
  sort_order: number;
  active: boolean;
  is_featured: boolean;
  description: string | null;
};

export const categoryName = (category: MarketplaceCategory) => category.display_name || category.name;
export const normalizeCategorySearch = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function matchesCategory(category: MarketplaceCategory, query: string) {
  const haystack = normalizeCategorySearch([categoryName(category), category.name, category.slug, category.description, ...category.aliases].join(" "));
  return normalizeCategorySearch(query).split(/\s+/).every(word => haystack.includes(word));
}
export function resolveCategory(categories: MarketplaceCategory[], slug: string) {
  const active = categories.filter(category => category.active);
  return active.find(category => category.slug === slug) || active.find(category => category.seo_slug === slug) || active.find(category => category.aliases.includes(slug));
}
