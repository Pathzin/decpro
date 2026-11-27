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
