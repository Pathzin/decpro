import type { PublicProvider } from "@/lib/growth/types";

/* Fictional profiles used ONLY while running `next dev`, so the landing can be
   previewed fully populated. They are flagged `is_demo` (rendered as
   "Perfil demonstrativo"), never written to the database and never served in a
   production build. */
const samples: [string, string, string, string, string, number | null, number, boolean][] = [
  ["Aurora Decorações", "Decoração", "decoration", "Assis", "decoration", 4.9, 38, true],
  ["Essenza Buffet", "Buffet", "buffet", "Marília", "buffet", 4.8, 52, true],
  ["Horizonte Fotografia", "Fotógrafos", "photographer", "Cândido Mota", "events/champagne-toast", 5, 21, true],
  ["Encanto Espaço de Eventos", "Espaços", "venue", "Palmital", "garden-ceremony", 4.7, 64, false],
  ["Memória Doces & Bolos", "Bolos e doces", "cake", "Assis", "events/sparkler-cake", 4.9, 17, true],
  ["Pequenos Sonhos Festas", "Festa infantil", "kids", "Marília", "events/kids-candles", 4.6, 29, false],
  ["Luz & Som Produções", "Música", "dj", "São Paulo", "lighting", 4.8, 45, true],
  ["Flor de Lis Cerimonial", "Cerimonial", "ceremonial", "Assis", "flowers", null, 0, false],
];

const descriptions: Record<string, string> = {
  decoration: "Decoração autoral para casamentos e festas, com flores naturais, mobiliário próprio e montagem completa no dia.",
  buffet: "Buffet completo com cardápio personalizado, finger foods e equipe de garçons para eventos de 50 a 400 convidados.",
  photographer: "Fotografia documental de casamentos e eventos, com cobertura do making of à festa e álbum entregue em 30 dias.",
  venue: "Espaço ao ar livre com jardim, salão climatizado e estrutura para cerimônia e recepção no mesmo lugar.",
  cake: "Bolos artesanais e doces finos sob encomenda, com degustação e decoração combinando com o tema da festa.",
  kids: "Festas infantis temáticas com decoração, recreação e monitores, do convite à lembrancinha.",
  dj: "DJ, som e iluminação cênica para casamentos e festas, com repertório montado junto com os noivos.",
  ceremonial: "Assessoria e cerimonial do planejamento ao grande dia, coordenando fornecedores e o roteiro do evento.",
};

export function sampleProviders(): PublicProvider[] {
  return samples.map(([company, category, key, city, image, rating, reviews, verified], index) => ({
    is_demo: true,
    id: `sample-${index}`,
    slug: `demo-${key}-${(index % 5) + 1}`,
    name: company, company, category, category_slug: key,
    city, state: "SP", region_slug: "",
    description: descriptions[key],
    experience_years: null, starting_price: null,
    cover: `/images/landing/${image}.webp`, avatar: `/images/landing/${image}.webp`,
    trust: { rating, review_count: reviews, verified, response_hours: null, response_rate: null, completed_events: 0 },
  }));
}

export const showSampleProviders = process.env.NODE_ENV === "development";
