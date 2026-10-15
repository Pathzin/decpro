import type { Search } from "@/lib/marketplace/data";
import { ProviderListing } from "@/components/marketplace/providers";
export default async function FavoritesPage({searchParams}:{searchParams:Promise<Search>}){return <ProviderListing search={await searchParams} category="" title="Seus favoritos" path="/cliente/favoritos" favorites/>;}
