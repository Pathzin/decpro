"use server";
import { revalidatePath } from "next/cache";
import { providerIdentity } from "@/lib/marketplace/provider-access";
import { uuid } from "@/lib/workspace/validation";
import type { PublicOffering } from "@/lib/marketplace/public-services";
import type { FormState } from "@/components/action-form";

export async function savePublicServices(id: string, category: string | null, offerings: PublicOffering[], details: Record<string, string>): Promise<FormState> {
  const identity = await providerIdentity();
  if (!uuid(id) || !category || !Array.isArray(offerings) || offerings.length > 12 || JSON.stringify({ offerings, details }).length > 32768) return { error: "Confira os serviços e detalhes informados." };
  const { error } = await identity.supabase.rpc("decpro_save_public_services", { p_provider: id, p_category: category, p_offerings: offerings, p_details: details });
  if (error?.message?.startsWith("Provider category changed")) return {error:"Sua categoria mudou. Recarregue a página antes de salvar os detalhes públicos."};
  if (error) return { error: ["PGRST202", "42883"].includes(error.code) ? "A atualização dos serviços públicos ainda está pendente no banco." : "Não foi possível salvar. Confira os preços, os detalhes e sua permissão." };
  revalidatePath("/perfil-publico"); revalidatePath("/profissional/perfil"); revalidatePath("/p/[slug]", "page");
  return { success: "Serviços públicos atualizados." };
}
