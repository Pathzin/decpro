import type { SupabaseClient } from "@supabase/supabase-js";

type SidedMessage = { sender_user_id: string; sender_provider_id: string | null };

/** A message is "own" when it came from the viewer's side: the client, or the company the viewer speaks for. */
export function ownMessage(message: SidedMessage, userId: string, side: string | null) {
  // Professional messages recorded before sender_provider_id existed carry null: fall back to the author.
  return message.sender_provider_id ? message.sender_provider_id === side : message.sender_user_id === userId;
}

/** The provider the viewer speaks for in this conversation; null for the client. */
export async function providerSide(supabase: SupabaseClient, id: string): Promise<string | null> {
  const { data } = await supabase.from("conversations").select("provider_id,peer_provider_id").eq("id", id).single();
  if (!data) return null;
  if (!data.peer_provider_id) return data.provider_id;
  const { data: manages } = await supabase.rpc("decpro_manage_provider", { p_id: data.provider_id });
  return manages ? data.provider_id : data.peer_provider_id;
}
