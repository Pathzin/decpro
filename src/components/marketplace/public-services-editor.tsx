import type { SupabaseClient } from "@supabase/supabase-js";
import type { PublicServices } from "@/lib/marketplace/public-services";
import { PublicServicesForm } from "./public-services-form";

export async function PublicServicesEditor({ supabase, id }: { supabase: SupabaseClient; id: string }) {
  const { data, error } = await supabase.rpc("decpro_provider_public_services", { p_provider: id });
  if (error || !data) return <p role="status">{error && ["PGRST202", "42883"].includes(error.code) ? "A atualização dos serviços públicos está pendente no banco. Os demais campos do perfil continuam disponíveis." : "Não foi possível carregar os serviços públicos. Tente novamente."}</p>;
  return <PublicServicesForm key={data.config.category} id={id} initial={data as PublicServices}/>;
}
