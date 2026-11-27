import type { IconName } from "@/components/icon";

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
