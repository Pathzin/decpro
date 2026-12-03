"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/browser";
import { inboxChanges, messageEventTracker, type InboxState } from "@/lib/message-events";
const Inbox = createContext<{ unread: number; sound: boolean;support?:number;notifications?:number;proposals?:number;contracts?:number; setSound?: (value: boolean) => Promise<void>; refresh?: () => void; error: string }>({ unread: 0, sound: false, error: "" });
export function MessageInboxLive({ userId, children }: { userId: string; children: ReactNode }) {
  const [state, setState] = useState<InboxState>({ unread: 0, sound: false, latest: [] }), [error, setError] = useState("");
  const router = useRouter(), audio = useRef<AudioContext | null>(null), reload = useRef<() => void>(() => {});
  const refreshInbox = useCallback(() => reload.current(), []);
  useEffect(() => {
    const client = browserClient(), track = messageEventTracker(); let active = true, loading = false, queued = false, initialized = false;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined, signature = "";
    function unlock() {
      try { audio.current ??= new AudioContext(); void audio.current.resume().catch(() => {}); } catch { /* Audio is optional. */ }
    }
    function play() {
      const context = audio.current;
      if (!context || context.state !== "running") return;
      try {
        const oscillator = context.createOscillator(), gain = context.createGain();
        oscillator.connect(gain); gain.connect(context.destination); oscillator.frequency.value = 660;
        gain.gain.setValueAtTime(0.08, context.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.18);
        oscillator.start(); oscillator.stop(context.currentTime + 0.2);
      } catch { /* Never interrupt a conversation because audio failed. */ }
    }
    async function refresh() {
      if (!active) return;
      if (loading) { queued = true; return; } loading = true;
      try {
        const { data, error } = await client.rpc("decpro_message_inbox_state");
        if (active && !error && data) {
          const next = data as InboxState, fresh = track(next.latest);
          setState(next);
          if (fresh && next.sound) play();
          const nextSignature = `${next.unread}:${next.support}:${next.notifications}:${next.proposals}:${next.contracts}:${next.revision}:${next.latest.map(event => event.id).join(",")}`;
          if (initialized && nextSignature !== signature) { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => router.refresh(), 300); }
          signature = nextSignature;
          initialized = true;
        }
      } catch { /* Realtime/poll transport failure is retried on the next tick. */ }
      finally { loading = false; if (queued) { queued = false; void refresh(); } }
    }
    reload.current = () => { void refresh(); };
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);
    window.addEventListener("focus", onVisible); document.addEventListener("visibilitychange", onVisible);
    const channel = client.channel(`message-inbox:${userId}`);
    for (const change of inboxChanges(userId)) channel.on("postgres_changes", change, () => { void refresh(); });
    channel.subscribe(() => { void refresh(); });
    void refresh(); const timer = setInterval(onVisible, 15000);
    return () => { active = false; clearInterval(timer); clearTimeout(refreshTimer); void client.removeChannel(channel); window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); window.removeEventListener("focus", onVisible); document.removeEventListener("visibilitychange", onVisible); void audio.current?.close().catch(() => {}); audio.current = null; };
  }, [router, userId]);
  async function setSound(enabled: boolean) {
    setError("");
    try {
      const { error } = await browserClient().rpc("decpro_set_message_sound", { p_enabled: enabled });
      if (error) throw error;
      setState(previous => ({ ...previous, sound: enabled }));
    } catch { setError("Não foi possível salvar o som. Tente novamente."); }
  }
  return <Inbox.Provider value={{ unread: state.unread,support:state.support,notifications:state.notifications,proposals:state.proposals,contracts:state.contracts, sound: state.sound, setSound, refresh: refreshInbox, error }}>{children}</Inbox.Provider>;
}
export function MessageBadge() { const { unread } = useContext(Inbox); return unread > 0 ? <span className="message-count" aria-label={`${unread} mensagens não lidas`}>{unread > 99 ? "99+" : unread}</span> : null; }
export function MessageSoundPreference() { const { sound, setSound, error } = useContext(Inbox); return <div className="message-sound"><label><input type="checkbox" checked={sound} onChange={event => { void setSound?.(event.target.checked); }}/> Som de mensagens</label>{error && <p role="alert">{error}</p>}</div>; }

export function PortalBadge({kind}:{kind:"messages"|"proposals"|"notifications"|"contracts"}){const state=useContext(Inbox),count=kind==="messages"?state.unread:state[kind]||0;return count>0?<span className="message-count" aria-label={count+" pendentes"}>{count>99?"99+":count}</span>:null;}

export function SiteSupportBadge(){const {support=0}=useContext(Inbox);return support>0?<span className="message-count" aria-label={`${support} mensagens de suporte não lidas`}>{support>99?"99+":support}</span>:null;}

/** Lets a chat refresh the badges right after it marks messages read (reads arrive only by the poll). */
export function useInboxRefresh() { return useContext(Inbox).refresh; }
