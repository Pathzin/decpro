import { brazilianStates } from "./profile-options";

type Presentation = { professional_name: unknown; company_name: unknown; category_id: unknown; city: unknown; state: unknown };
export function publicationMissing(profile: Presentation, categories: { id: string; active?: boolean }[]) {
  const missing: string[] = [];
  for (const [key, label, min, max] of [["professional_name", "nome profissional", 2, 150], ["company_name", "nome da empresa", 2, 150], ["city", "cidade base", 2, 100]] as const) {
    const size = String(profile[key] || "").trim().length;
    if (size < min || size > max) missing.push(label);
  }
  if (!categories.some(category => category.id === profile.category_id && category.active !== false)) missing.push("categoria ativa");
  if (!brazilianStates.includes(String(profile.state || "").trim().toUpperCase())) missing.push("UF válida");
  return missing;
}
