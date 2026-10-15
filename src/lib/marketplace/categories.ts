import "server-only";
import {cache} from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { categoryName, type MarketplaceCategory } from "./category-types";

// PostgREST has a row cap. Read the complete, ordered catalog in bounded pages.
export const loadCategories = cache(async function loadCategories(supabase: SupabaseClient, includeInactive = false) {
  const categories: MarketplaceCategory[] = [];
  for (let offset = 0; ; offset += 200) {
    let query = supabase.from("provider_categories").select("id,name,display_name,slug,seo_slug,aliases,icon,sort_order,active,is_featured,description").order("sort_order").order("id");
    if (!includeInactive) query = query.eq("active", true);
    const { data, error } = await query.range(offset, offset + 199);
    if (error) throw new Error("Não foi possível carregar as categorias do marketplace.");
    categories.push(...(data || []) as MarketplaceCategory[]);
    if ((data?.length || 0) < 200) return categories;
  }
});
export async function categoryOptions(supabase: SupabaseClient, includeInactive = false) {
  return (await loadCategories(supabase, includeInactive)).map(category => ({ ...category, name: categoryName(category) }));
}
