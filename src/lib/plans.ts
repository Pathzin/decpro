// shortcut: paid plans stay off during the free launch; every provider goes to manual review.
// Set to true to bring back plan choice and payment once plans are launched.
export const PLANS_ENABLED = false;

export const plans = [
  { id: "monthly", name: "Mensal", price: "R$ 49,90", amount: "49,90", duration: "1 mês", billing: "por mês", subtitle: "Para começar", description: "Ideal para conhecer a plataforma e organizar seus eventos com mais praticidade." },
  { id: "quarterly", name: "Trimestral", price: "R$ 139,99", amount: "139,99", duration: "3 meses", billing: "por trimestre", subtitle: "Mais escolhido", description: "Equilíbrio entre recursos e investimento para ganhar tempo e profissionalizar sua gestão." },
  { id: "annual", name: "Anual", price: "R$ 579,90", amount: "579,90", duration: "12 meses", billing: "por ano", subtitle: "Escala e economia", description: "Para quem deseja crescer com consistência e planejar sua operação ao longo do ano." },
] as const;

export type PlanId = typeof plans[number]["id"];
export function isPlanId(value: unknown): value is PlanId {
  return plans.some(plan => plan.id === value);
}
export function planLabel(value: string | null) {
  return plans.find(plan => plan.id === value)?.name || "Plano não escolhido";
}
export function paymentLabel(value: string | null) {
  return ({ awaiting_plan: "Plano não escolhido", awaiting_payment: "Aguardando pagamento", paid: "Pagamento confirmado" } as Record<string, string>)[value || "awaiting_plan"] || "Pagamento não confirmado";
}
export function whatsappUrl({ organizationName, fullName, email, planId }: { organizationName: string; fullName: string; email: string; planId: PlanId }) {
  const plan = plans.find(item => item.id === planId)!;
  const text = ["Olá! Acabei de criar minha conta no Romam e gostaria de finalizar minha assinatura.", "", `Empresa: ${organizationName}`, `Responsável: ${fullName}`, `Plano: ${plan.name}`, `Valor: ${plan.price}`, `E-mail: ${email}`].join("\n");
  return `https://wa.me/5518996716753?text=${encodeURIComponent(text)}`;
}
