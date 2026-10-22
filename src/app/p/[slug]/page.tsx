import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { publicProviderImage } from "@/lib/marketplace/demo";
import { publicProfile } from "@/lib/growth/data";
import { siteOrigin } from "@/lib/public-data";
import { providerSchema, serializeSchema } from "@/lib/growth/links";
import { breadcrumbSchema, publicMetadata } from "@/lib/growth/seo";
import { PublicProfileView } from "@/components/growth/public-provider";
import { page, type Search } from "@/lib/marketplace/data";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Search> };
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params, n = page((await searchParams) || {}), p = await publicProfile(slug, n);
  if (!p) notFound();
  const title = `${p.company} | ${p.category} em ${p.city} | DecPro`;
  const description = p.description.slice(0, 160) || `${p.category} em ${p.city}, ${p.state}. Conheça o perfil e converse pelo DecPro.`;
  return publicMetadata(siteOrigin(), `/p/${slug}`, title, description, { image: p.cover ? publicProviderImage(p, p.cover) || undefined : undefined, imageAlt: `Trabalho de ${p.company}`, index: !p.is_demo && n === 1, follow: !p.is_demo });
}
export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params, n = page((await searchParams) || {}), p = await publicProfile(slug, n);
  if (!p) notFound();
  const nonce = (await headers()).get("x-nonce") || undefined;
  const origin = siteOrigin();
  return <><PublicProfileView p={p} portfolioPage={n}/>{!p.is_demo && <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeSchema({ "@context": "https://schema.org", "@graph": [providerSchema(p, `${origin}/p/${slug}`), breadcrumbSchema([{ name: "DecPro", url: origin }, { name: `${p.category} em ${p.city}`, url: `${origin}/${p.category_slug}/${p.region_slug}` }, { name: p.company, url: `${origin}/p/${slug}` }])] }) }}/>}</>;
}
