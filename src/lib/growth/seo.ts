import type { Metadata } from "next";

export function publicMetadata(origin: string, path: string, title: string, description: string, options: { index?: boolean; follow?: boolean; image?: string; imageAlt?: string } = {}): Metadata {
  const url = new URL(path, origin).href;
  const images = options.image ? [{ url: new URL(options.image, origin).href, alt: options.imageAlt || title }] : [];
  return { title, description, alternates: { canonical: url }, robots: { index: options.index ?? true, follow: options.follow ?? true },
    openGraph: { title, description, url, type: "website", siteName: "DecPro", locale: "pt_BR", images },
    twitter: { card: images.length ? "summary_large_image" : "summary", title, description, images: images.map(image => image.url) } };
}

export function breadcrumbSchema(items: { name: string; url: string }[]) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url })) };
}
