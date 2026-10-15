import "server-only";
import { createClient } from "@supabase/supabase-js";
import { CHALLENGE_TTL, requirePlatformAdmin } from "@/lib/admin";

// Called only after bcrypt succeeds. The privileged key never enters the SSR client.
export async function registerAdminChallenge(userId: string, sessionId: string) {
  const identity = await requirePlatformAdmin();
  if (identity.user.id !== userId || identity.sessionId !== sessionId) return false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return false;
  const server = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { error } = await server.rpc("decpro_issue_admin_challenge", {
    p_user_id: userId, p_session_id: sessionId, p_ttl: CHALLENGE_TTL,
  });
  return !error;
}
