// Base path of the platform administration console. The route is not a
// security boundary by itself: every admin page and action still calls the
// server-side admin guards (session, membership, challenge).
export const ADMIN_BASE = "/daniel/olimbo@@/decpro22";
const LEGACY_ADMIN_BASE = "/sitedoamor";

// Database triggers created before the route move still store links under the
// legacy base. Rewrite them when read so old notifications keep working.
export function currentAdminLink(link?: string | null) {
  if (!link) return link ?? undefined;
  return link === LEGACY_ADMIN_BASE || link.startsWith(LEGACY_ADMIN_BASE + "/") ? ADMIN_BASE + link.slice(LEGACY_ADMIN_BASE.length) : link;
}

// Administrators sign in with a username. Supabase Auth is keyed by email, so a
// username maps to a fixed internal address on a domain we do not receive mail
// for. An explicit email (containing @) is still accepted for existing accounts.
export const ADMIN_USERNAME_DOMAIN = "admin.romam.vercel.app";
export function adminLoginEmail(identifier: string) {
  const value = identifier.trim().toLowerCase();
  if (value.includes("@")) return value;
  return /^[a-z0-9._-]{3,64}$/.test(value) ? `${value}@${ADMIN_USERNAME_DOMAIN}` : "";
}
