import "server-only";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { landingCatalog } from "./catalog";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";

export async function loadLandingCatalog() {
  // Presence only avoids a guaranteed anonymous permission error; it grants no
  // authorization. PostgREST still enforces RLS on every attempted live read.
  const store = await cookies();
  if (!store.getAll().some(cookie => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"))) return landingCatalog;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("provider_categories")
      .select("id,name,display_name,slug,seo_slug,aliases,icon,sort_order,active,is_featured,description")
      .eq("active", true).order("sort_order").order("id").limit(200)
      .abortSignal(AbortSignal.timeout(1800));
    // Keep RLS intact. An authenticated visitor gets the live catalog; an
    // anonymous visitor gets only the existing navigation metadata snapshot.
    if (!error && data) return data as MarketplaceCategory[];
  } catch { /* The public navigation remains usable when catalog access is denied. */ }
  return landingCatalog;
}
