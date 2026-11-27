import type { PublicProvider } from "@/lib/growth/types";

/* Minimum bar for a profile to be featured on the home page. This only
   affects the landing showcase — every published profile still appears in
   search and category pages. A featured card needs a photo and a real
   description (a sentence or two, not keyboard noise). */
const MIN_DESCRIPTION = 40;
const MIN_WORDS = 6;

export function isShowcaseReady(provider: PublicProvider): boolean {
  if (!provider.cover && !provider.avatar) return false;
  const text = (provider.description || "").trim();
  if (text.length < MIN_DESCRIPTION) return false;
  if (text.split(/\s+/).filter(word => /\p{L}{2,}/u.test(word)).length < MIN_WORDS) return false;
  if (/(\p{L})\1{3,}/iu.test(text)) return false; // "oieeeeee", "aaaa"
  return true;
}
