import { redirect } from "next/navigation";
import type { Search } from "@/lib/marketplace/data";
import { regionQuery } from "../explore-redirect";

// Old portal category listings (/cliente/<slug>, /cliente/explorar/<slug>)
// open the public specialty page, which resolves slugs, SEO slugs and aliases.
export default async function CategoryPage({ params, searchParams }: { params: Promise<{ categoria: string }>; searchParams: Promise<Search> }) {
  const [{ categoria }, search] = await Promise.all([params, searchParams]);
  redirect(`/especialidades/${encodeURIComponent(categoria)}${regionQuery(search)}`);
}
