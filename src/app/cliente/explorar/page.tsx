import { clientIdentity, type Search, text } from "@/lib/marketplace/data";
import { loadCategories } from "@/lib/marketplace/categories";
import { CategoryDiscovery } from "@/components/marketplace/category-discovery";
import { ProviderListing, RankedProviderPreview } from "@/components/marketplace/providers";

export default async function Explore({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const { supabase, profile } = await clientIdentity();
  const categories = await loadCategories(supabase);
  return <><CategoryDiscovery categories={categories} search={search} city={profile.city} state={profile.state}/>{text(search,"tab")==="profissionais"?<ProviderListing search={search} category="" title="Profissionais encontrados" path="/cliente/explorar" headingLevel={2}/>:<RankedProviderPreview search={search} category="" title={text(search, "q") ? "Profissionais encontrados" : "Profissionais na sua região"} path="/cliente/explorar"/>}</>;
}
