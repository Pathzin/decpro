import "server-only";
import { cache } from "react";
import { anonymousClient } from "@/lib/public-data";
import { loadPublicCategories } from "@/lib/marketplace/categories";

// Live active metadata, shared with registration. A failed query stays visible;
// development snapshots must never replace the production catalog.
export const loadLandingCatalog = cache(async () => loadPublicCategories(anonymousClient()));
