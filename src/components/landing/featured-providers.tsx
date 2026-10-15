import { ProviderPhoto } from "@/components/ui/provider-photo";
import { ProviderPreviewSection } from "@/components/ui/provider-preview-section";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { Icon } from "@/components/icon";
import type { Provider } from "@/lib/marketplace/data";
import { images } from "@/lib/marketplace/data";
import { thumbnailPath } from "@/lib/workspace/images";
import s from "@/app/landing.module.css";

// Public reads only: existing RLS decides visibility, without a privileged key.
export async function loadFeaturedProviders() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { providers: [], covers: new Map<string, string>() };
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const { data, error } = await client.from("provider_profiles").select("id,professional_name,company_name,category_id,city,state,cover_path,provider_categories!inner(name,display_name,active)").eq("active", true).eq("provider_categories.active",true).order("updated_at", { ascending: false }).order("id").limit(2).abortSignal(AbortSignal.timeout(3000));
    if (error || !data) return { providers: [], covers: new Map<string, string>() };
    const providers = data.map(row => ({ ...row, category_name: (row.provider_categories as unknown as { name: string;display_name:string|null } | null)?.display_name || (row.provider_categories as unknown as {name:string}|null)?.name })) as unknown as Provider[];
    let covers = new Map<string, string>();
    try { covers = await images(client, providers.map(provider => provider.cover_path)); } catch { /* Private images stay private. */ }
    return { providers, covers };
  } catch { return { providers: [], covers: new Map<string, string>() }; }
}

export async function FeaturedProviders() {
  const { providers, covers } = await loadFeaturedProviders();
  const empty = <div className={s.emptyProviders}><span className={s.stepIcon}><Icon name="flower" /></span><div><h3>Boas conexões. Novas possibilidades.</h3><p>Conheça a rede de profissionais no seu espaço DecPro. Crie sua conta para explorar parceiros, portfólios e serviços para o seu evento.</p></div><Link href="/cadastro" className={s.secondaryCta}>Encontrar profissionais <span aria-hidden="true">→</span></Link></div>;
  return <section className={`${s.container} ${s.featured}`} id="solucoes" aria-labelledby="featured-title">
    <header className={s.featuredHeader}><div className={s.sectionIntro}><h2 id="featured-title">Profissionais em destaque</h2><p>Encontre decoradoras e fornecedores de confiança para tornar o seu evento inesquecível.</p></div></header>
    <ProviderPreviewSection providers={providers} empty={empty} moreHref="/cliente/explorar" renderCard={provider => {
      const cover = provider.cover_path && covers.get(thumbnailPath(provider.cover_path));
      return <article><Link href={`/cliente/profissionais/${provider.id}`} className={s.providerCard}>
        <div className={s.providerPhoto}><ProviderPhoto src={cover || null} name={provider.company_name || provider.professional_name}/></div>
        <div className={s.providerCopy}><h3>{provider.company_name || provider.professional_name}</h3><p>{provider.category_name || "Profissional de eventos"}</p><p className={s.location}><Icon name="pin" />{[provider.city, provider.state].filter(Boolean).join(", ")}</p></div>
      </Link></article>;
    }}/>
  </section>;
}
