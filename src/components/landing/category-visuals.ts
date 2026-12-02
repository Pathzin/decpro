import type { IconName } from "@/components/icon";
import { categoryName, resolveCategory, type MarketplaceCategory } from "@/lib/marketplace/category-types";

// Presentation groups reference existing catalog IDs, not new categories.
export const categoryVisuals: { key: string; label: string; ids: string[]; icon: IconName; image: string; alt: string }[] = [
  { key: "decoration", label: "Decoração", ids: ["decorator"], icon: "flower", image: "decoration", alt: "Mesa de recepção com flores, velas e taças" },
  { key: "buffet", label: "Buffet", ids: ["buffet"], icon: "chef", image: "buffet", alt: "Mini sanduíches e aperitivos preparados para uma celebração" },
  { key: "photography", label: "Foto e Vídeo", ids: ["photographer", "filmmaker"], icon: "camera", image: "photography", alt: "Câmera profissional em fundo escuro" },
  { key: "venues", label: "Espaços", ids: ["venue"], icon: "suppliers", image: "ceremony", alt: "Espaço de cerimônia com arco de flores e vista para o mar" },
  { key: "music", label: "Música", ids: ["band", "dj"], icon: "microphone", image: "music", alt: "Músicos em apresentação com saxofone e microfone" },
  { key: "ceremonial", label: "Cerimonial", ids: ["ceremonial"], icon: "heart", image: "flowers", alt: "Arranjo floral delicado para a cerimônia" },
  { key: "flowers", label: "Flores", ids: ["florist"], icon: "flower", image: "flowers", alt: "Arranjo de flores em tons suaves sobre a mesa" },
  { key: "sweets", label: "Doces e bolos", ids: ["sweets"], icon: "heart", image: "cake", alt: "Bolo de casamento branco decorado com flores de açúcar" },
];

/** Photo for each catalog category, by category ID (paths under /public/images). */
export const categoryImages: Record<string, string> = {
  decorator: "home/specialties/decoration", buffet: "home/specialties/buffet", photographer: "home/specialties/photography",
  filmmaker: "categorias/filmmaker", venue: "home/specialties/venue", band: "home/specialties/music", dj: "categorias/dj",
  ceremonial: "home/specialties/ceremonial", florist: "home/specialties/flowers", sweets: "home/specialties/sweets",
  lighting: "categorias/lighting", bartender: "categorias/bartender", cooks: "categorias/cooks",
  furniture_rental: "categorias/furniture_rental", car_rental: "categorias/car_rental", formalwear: "categorias/formalwear",
  makeup: "categorias/makeup", hairdressers: "categorias/hairdressers", invitations: "categorias/invitations",
  security: "categorias/security", other: "categorias/other",
};

export type Specialty = { key: string; label: string; note: string; ids: string[]; image: string | null; icon: IconName; alt: string };
const visualIcon = (id: string): IconName => categoryVisuals.find(group => group.ids.includes(id))?.icon || "suppliers";

/** Every active category as its own specialty, keyed by its public slug. */
export function categorySpecialties(categories: MarketplaceCategory[]): Specialty[] {
  return categories.filter(category => category.active).map(category => {
    const label = categoryName(category);
    return { key: category.slug, label, note: category.description || `${label} para o seu evento`, ids: [category.id], image: categoryImages[category.id] ? `/images/${categoryImages[category.id]}.webp` : null, icon: visualIcon(category.id), alt: label };
  });
}

/** A /especialidades/[key] page: one of the home groups or a single category (slug, SEO slug or alias). */
export function resolveSpecialty(key: string, categories: MarketplaceCategory[]): Specialty | null {
  const group = categoryVisuals.find(item => item.key === key);
  if (group) {
    const ids = categories.filter(category => category.active && group.ids.includes(category.id)).map(category => category.id);
    return ids.length ? { key, label: group.label, note: "", ids, image: null, icon: group.icon, alt: group.alt } : null;
  }
  const category = resolveCategory(categories, key);
  return category ? categorySpecialties([category])[0] : null;
}

