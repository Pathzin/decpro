import type { PublicProvider } from "@/lib/growth/types";

/* Demonstration profiles for the home showcase. Each card mirrors one of the
   database demo profiles (decpro_demo_providers: same name, category, city and
   slug), so the link opens a real "Perfil demonstrativo" page. Demo profiles
   have no reviews or verification, so none are shown. They only fill the grid
   after the real, showcase-ready profiles. */
const samples: [company: string, category: string, categorySlug: string, key: string, city: string, image: string, n: number][] = [
  ["Aurora Decoradoras", "Decoradoras", "decoradoras", "decoration", "Assis", "decoration", 1],
  ["Essenza Buffet", "Buffet", "buffet", "buffet", "Palmital", "buffet", 3],
  ["Horizonte Fotógrafos", "Fotógrafos", "fotografos", "photographer", "Cândido Mota", "events/champagne-toast", 2],
  ["Encanto Chácaras e Salões", "Chácaras e Salões", "chacaras-saloes", "venue", "Marília", "garden-ceremony", 4],
  ["Memória Doces e Confeitaria", "Doces e Confeitaria", "doces-confeitaria", "cake", "São Paulo", "events/sparkler-cake", 5],
  ["Aurora Floriculturas", "Floriculturas", "floriculturas", "flowers", "Assis", "flowers", 1],
  ["Horizonte DJ", "DJ", "dj", "dj", "Cândido Mota", "lighting", 2],
  ["Essenza Cerimonialista", "Cerimonialista", "cerimonialista", "ceremonial", "Palmital", "ceremony", 3],
];

const descriptions: Record<string, string> = {
  decoration: "Decoração autoral para casamentos e festas, com flores naturais, mobiliário próprio e montagem completa no dia.",
  buffet: "Buffet completo com cardápio personalizado, finger foods e equipe de garçons para eventos de 50 a 400 convidados.",
  photographer: "Fotografia documental de casamentos e eventos, com cobertura do making of à festa e álbum entregue em 30 dias.",
  venue: "Espaço ao ar livre com jardim, salão climatizado e estrutura para cerimônia e recepção no mesmo lugar.",
  cake: "Bolos artesanais e doces finos sob encomenda, com degustação e decoração combinando com o tema da festa.",
  flowers: "Arranjos, buquês e decoração floral sob medida, com flores da estação escolhidas junto com você.",
  dj: "DJ, som e iluminação cênica para casamentos e festas, com repertório montado junto com os noivos.",
  ceremonial: "Assessoria e cerimonial do planejamento ao grande dia, coordenando fornecedores e o roteiro do evento.",
};

export function sampleProviders(): PublicProvider[] {
  return samples.map(([company, category, categorySlug, key, city, image, n]) => ({
    is_demo: true,
    id: `demo-${categorySlug}-${n}`,
    slug: `demo-${categorySlug}-${n}`,
    name: company, company, category, category_slug: categorySlug,
    city, state: "SP", region_slug: "",
    description: descriptions[key],
    experience_years: null, starting_price: null,
    cover: `/images/landing/${image}.webp`, avatar: `/images/landing/${image}.webp`,
    trust: { rating: null, review_count: 0, verified: false, response_hours: null, response_rate: null, completed_events: 0 },
  }));
}

/* Legacy landing component: previews only, never in production builds. */
export const showSampleProviders = process.env.NODE_ENV === "development";
/* Home showcase: completes the grid with demo profiles (labelled "Perfil
   demonstrativo") after the real ones, in development only and unless the
   marketplace is unavailable. Production shows real profiles only. */
export const fillHomeWithDemoProfiles = process.env.NODE_ENV === "development";
