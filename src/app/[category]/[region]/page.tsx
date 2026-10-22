import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";
import { localProviders } from "@/lib/growth/data";
import { siteOrigin } from "@/lib/public-data";
import { serializeSchema } from "@/lib/growth/links";
import { breadcrumbSchema, publicMetadata } from "@/lib/growth/seo";
import { PublicProviderCard } from "@/components/growth/public-provider";
import { PublicBreadcrumbs } from "@/components/growth/public-breadcrumbs";
import { page, type Search } from "@/lib/marketplace/data";
import styles from "@/components/growth/growth.module.css";
type Props = { params: Promise<{ category: string; region: string }>; searchParams: Promise<Search> };
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { category, region } = await params, p = page(await searchParams), data = await localProviders(category, region, p);
  if (!data) notFound();
  const title = `${data.category} em ${data.city} – ${data.state} | DecPro`, description = `Encontre ${data.category.toLowerCase()} que atendem ${data.city}, ${data.state}. Compare perfis, trabalhos e avaliações reais.`;
  return publicMetadata(siteOrigin(), `/${data.category_slug}/${region}`, title, description, { index: data.indexable && p === 1, image: "/images/landing/hero-bride.webp", imageAlt: "Inspiração para seu evento no DecPro" });
}
export default async function Page({ params, searchParams }: Props) {
  const { category, region } = await params, p = page(await searchParams), data = await localProviders(category, region, p);
  if (!data) notFound();
  const origin = siteOrigin(), nonce = (await headers()).get("x-nonce") || undefined;
  const schema = breadcrumbSchema([{ name: "DecPro", url: origin }, { name: `${data.category} em ${data.city}`, url: `${origin}/${data.category_slug}/${region}` }]);
  return <><a href="#fornecedores-regionais" className={styles.skipLink}>Ir para os fornecedores</a><main id="fornecedores-regionais" tabIndex={-1} className={styles.page}>
    <header className={styles.header}><Link href="/">DecPro</Link><Link href="/cadastro/cliente">Planejar meu evento</Link></header>
    <PublicBreadcrumbs items={[{ name: "DecPro", href: "/" }, { name: `${data.category} em ${data.city} – ${data.state}` }]}/>
    <section className={styles.hero}><p>Profissionais para o seu evento</p><Link href={`/buscar?${new URLSearchParams({ category: data.category_slug, city: data.city, state: data.state })}`}>Refinar busca por nome ou serviço →</Link><h1>{data.category} em {data.city} – {data.state}</h1><p>{data.real_total ?? data.total} profissionais reais publicados que atendem a região.</p>{(data.demo_total || 0) > 0 && <p>{data.demo_total} perfis demonstrativos para conhecer os recursos do DecPro.</p>}</section>
    <div className={styles.grid}>{data.rows.map(r => <PublicProviderCard key={r.id} p={r}/>)}</div>
    {!data.rows.length && <p>Ainda não encontramos profissionais dessa categoria na sua região.</p>}
    <nav className={styles.actions} aria-label="Paginação dos fornecedores regionais">{p > 1 && <Link rel="prev" href={`?page=${p - 1}`}>Anterior</Link>}{p * 12 < data.total && <Link rel="next" href={`?page=${p + 1}`}>Próxima</Link>}</nav>
    <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeSchema(schema) }}/>
  </main></>;
}
