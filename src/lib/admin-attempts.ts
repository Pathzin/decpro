import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Always atomic and shared across instances. The RPC derives auth.uid(); there
// is no supplied user ID, local-memory fallback, or reset after a successful try.
export async function takeChallengeAttempt(client: SupabaseClient) {
  const { data, error } = await client.rpc("decpro_take_admin_attempt");
  return !error && data === true;
}
