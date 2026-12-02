import type { MetadataRoute } from "next";
import { anonymousClient, siteOrigin } from "@/lib/public-data";
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin(), rows: MetadataRoute.Sitemap = [{ url: origin, priority: 1 }, { url: origin + "/como-funciona", priority: 0.8 }], seen = new Set<string>();
  let total = 1;
  for (let page = 1; (page - 1) * 500 < total; page++) {
    const { data, error } = await anonymousClient().rpc("decpro_public_index_page", { p_page: page });
    if (error || !data || !Number.isSafeInteger(data.total) || data.total < 0 || !Array.isArray(data.rows) || data.rows.length > 500) throw Error("Sitemap indisponível.");
    total = data.total;
    if (total > 49998) throw Error("Configure partições de sitemap para mais de 50.000 URLs.");
    if (data.rows.length !== Math.min(500, Math.max(0, total - (page - 1) * 500))) throw Error("Sitemap incompleto. Tente novamente.");
    for (const path of data.rows) {
      // Only the existing public routes are eligible; never accept external or
      // private URLs from malformed transport. SQL still decides publication.
      if (typeof path !== "string" || path.length > 240 || !/^\/(?:(?:p|e)\/[a-z0-9]+(?:-[a-z0-9]+)*|[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*-[a-z]{2})$/.test(path) || /^\/(?:daniel|cliente|dashboard|comercial|eventos|profissional|auth|api)(?:\/|$)/.test(path)) throw Error("URL pública inválida no sitemap.");
      if (!seen.has(path)) { seen.add(path); rows.push({ url: origin + path, changeFrequency: "weekly" }); }
    }
  }
  return rows;
}
