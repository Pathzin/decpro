import "server-only";
import { clientIdentity } from "@/lib/marketplace/data";

export type ClientRequest = { id: string; created_at: string; provider_id: string; service: string; company: string; city: string; state: string; status: "sent" | "read" | "proposal"; conversation_id: string | null; proposal_id: string | null; proposal_state: string | null; contract_id: string | null };
export type ClientRequestPage = { total: number; rows: ClientRequest[]; error?: string };
export async function clientRequests(page = 1): Promise<ClientRequestPage> {
  const { supabase } = await clientIdentity();
  const { data, error } = await supabase.rpc("decpro_client_requests_page", { p_page: page });
  if (error || !data) return { total: 0, rows: [], error: error && ["PGRST202", "42883"].includes(error.code) ? "O acompanhamento de solicitações aguarda atualização do banco. Suas conversas e propostas continuam disponíveis." : "Não foi possível carregar suas solicitações. Tente novamente." };
  return data as ClientRequestPage;
}
