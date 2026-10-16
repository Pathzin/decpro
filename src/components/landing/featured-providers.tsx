import { ProviderPreviewSection } from "@/components/ui/provider-preview-section";
import { PublicProviderCard } from "@/components/growth/public-provider";
import { localProviders } from "@/lib/growth/data";
import Link from "next/link";
import { Icon } from "@/components/icon";
import s from "@/app/landing.module.css";

// Legacy preview consumers use the SAME public DTO/RPC as regional discovery.
// No anonymous table SELECT, signed private images or fallback provider rows.
export async function loadFeaturedProviders(category?: string, region?: string) {
  if (!category || !region) return { providers: [] };
  const page = await localProviders(category, region);
  return { providers: (page?.rows || []).slice(0, 2) };
}

export async function FeaturedProviders({ category, region }: { category?: string; region?: string } = {}) {
  const { providers } = await loadFeaturedProviders(category, region);
  const empty = <div className={s.emptyProviders}><span className={s.stepIcon}><Icon name="flower"/></span><div><h3>Boas conexões. Novas possibilidades.</h3><p>Escolha uma categoria e uma cidade na busca para conhecer os perfis públicos reais.</p></div><Link href="/cadastro" className={s.secondaryCta}>Encontrar profissionais →</Link></div>;
  return <section className={s.container} id="solucoes" aria-labelledby="featured-title"><h2 id="featured-title">Profissionais em destaque</h2><ProviderPreviewSection providers={providers} empty={empty} moreHref="/cliente/explorar" renderCard={provider => <PublicProviderCard p={provider}/>}/></section>;
}
