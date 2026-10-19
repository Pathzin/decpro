import "server-only";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { sensitiveDestination } from "@/lib/admin-sensitive-destination";
export async function requireSensitiveAdmin(destination = "/sitedoamor/clientes") {
  const identity = await requireAdmin();
  const { data, error } = await identity.supabase.rpc("decpro_has_sensitive_challenge");
  if (error || data !== true) redirect(`/sitedoamor/clientes/verificacao?next=${encodeURIComponent(sensitiveDestination(destination))}`);
  return identity;
}
