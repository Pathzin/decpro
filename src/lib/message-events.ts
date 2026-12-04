export type InboxState = { unread: number; sound: boolean; support?:number; notifications?:number;proposals?:number;contracts?:number;revision?: string | null; latest: { id: string; created_at: string }[] };
// A new mount establishes a baseline. Polls/realtime retries never replay it.
export function messageEventTracker() {
  let initialized = false, watermark = "";
  const seen = new Set<string>();
  return (events: InboxState["latest"]) => {
    let fresh = false;
    for (const event of events) {
      if (initialized && !seen.has(event.id) && event.created_at >= watermark) fresh = true;
      seen.add(event.id);
    }
    watermark = events.reduce((latest, event) => event.created_at > latest ? event.created_at : latest, watermark);
    initialized = true;
    if (seen.size > 500) { const retained = events.map(event => event.id); seen.clear(); retained.forEach(id => seen.add(id)); }
    return fresh;
  };
}

/**
 * Realtime sources of the inbox badge. Each one is filtered to the viewer: every new message,
 * proposal or contract notice is a planning_reminders row addressed to its recipient, so the
 * panel never listens to other people's conversations. The chat refreshes the badge after its own
 * reads (useInboxRefresh); reads by a teammate arrive by the poll.
 */
export const inboxChanges = (userId: string) => [
  { event: "*", schema: "public", table: "planning_reminders", filter: `recipient_user_id=eq.${userId}` },
] as const;
