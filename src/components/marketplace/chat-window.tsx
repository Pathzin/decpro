"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/browser";
import { messagePage, sendMessage, markMessagesRead, type ChatMessage } from "@/app/conversation-actions";
import { ownMessage } from "@/lib/chat-side";
import { useInboxRefresh } from "./message-inbox-live";
import s from "./portal.module.css";

export function ChatWindow({ id, userId, side, name, initial }: { id: string; userId: string; side: string | null; name: string; initial: ChatMessage[] }) {
  const path = usePathname();
  const router = useRouter();
  const refreshInbox = useInboxRefresh();
  const back = path.startsWith("/cliente") ? "/cliente/conversas" : path.startsWith("/profissional") ? "/profissional/conversas" : "/conversas";
  const [messages, setMessages] = useState(initial);
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [older, setOlder] = useState(initial.length === 40);
  const [inHistory, setInHistory] = useState(false);
  const [status, setStatus] = useState("Conectando…");
  const bottom = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLElement>(null);
  useEffect(()=>{
    const element=container.current;if(!element)return;
    const viewport=window.visualViewport;
    let frame=0;
    let fullHeight=viewport?.height||window.innerHeight;
    const resize=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(!window.matchMedia("(max-width:768px)").matches){element.style.removeProperty("--chat-viewport");delete element.dataset.keyboard;return;}const height=viewport?.height||window.innerHeight;fullHeight=Math.max(fullHeight,height);const keyboard=element.contains(document.activeElement)&&height<fullHeight-120;element.dataset.keyboard=String(keyboard);const top=keyboard?72:Math.max(0,element.getBoundingClientRect().top-(viewport?.offsetTop||0));element.style.setProperty("--chat-top",`${(viewport?.offsetTop||0)+72}px`);element.style.setProperty("--chat-viewport",`${Math.max(keyboard?100:160,height-top-12)}px`);});};
    const focus=()=>{if(window.matchMedia("(max-width:768px)").matches)element.scrollIntoView({block:"start",behavior:"instant"});resize();};
    resize();viewport?.addEventListener("resize",resize);window.addEventListener("resize",resize);element.addEventListener("focusin",focus);
    return()=>{cancelAnimationFrame(frame);viewport?.removeEventListener("resize",resize);window.removeEventListener("resize",resize);element.removeEventListener("focusin",focus);};
  },[]);
  const sending = useRef(false);
  const historyMode = useRef(false);
  const refreshRunning = useRef(false);
  const refreshAgain = useRef(false);
  const refresh = useCallback(async () => {
    if (historyMode.current) return;
    if (refreshRunning.current) { refreshAgain.current = true; return; }
    refreshRunning.current = true;
    try {
      do {
        refreshAgain.current = false;
        const latest = await messagePage(id);
        if (!historyMode.current) {
          setMessages([...latest].reverse());
          setOlder(latest.length === 40);
          if (document.visibilityState === "visible") { await markMessagesRead(id); refreshInbox?.(); }
        }
      } while (refreshAgain.current && !historyMode.current);
    } catch { setError("Não foi possível atualizar a conversa."); }
    finally { refreshRunning.current = false; }
  }, [id, refreshInbox]);

  useEffect(() => {
    const supabase = browserClient();
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session && session.user.id !== userId)) {
        historyMode.current = true;
        setMessages([]);
        router.replace("/entrar");
      }
    });
    const channel = supabase.channel(`conversation:${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, () => { void refresh(); })
      .subscribe((state: string) => {
        setStatus(state === "SUBSCRIBED" ? "Conectado" : "Reconectando…");
        if (state === "SUBSCRIBED") void refresh();
      });
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 15000);
    const focus = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    if (document.visibilityState === "visible") void markMessagesRead(id).then(() => refreshInbox?.(), () => {});
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
      authListener.subscription.unsubscribe();
      void supabase.removeChannel(channel);
    };
  }, [id, userId, refresh, router, refreshInbox]);

  useEffect(() => { if (!historyMode.current) bottom.current?.scrollIntoView({ block: "nearest" }); }, [messages]);

  async function loadOlder() {
    const first = messages[0];
    if (!first || loadingHistory) return;
    setLoadingHistory(true);
    historyMode.current = true;
    try {
      const data = await messagePage(id, { created_at: first.created_at, id: first.id });
      if (data.length) { setMessages([...data].reverse()); setInHistory(true); }
      else if (!inHistory) historyMode.current = false;
      setOlder(data.length === 40);
    } catch {
      historyMode.current = inHistory;
      setError("Não foi possível carregar mensagens anteriores.");
    } finally { setLoadingHistory(false); }
  }

  async function showRecent() {
    historyMode.current = false;
    setInHistory(false);
    await refresh();
  }

  return <section ref={container} className={s.chat} aria-label={`Conversa com ${name}`}>
    <header className={s.chatHeader}><Link href={back} aria-label="Voltar às conversas">←</Link><strong>{name}</strong><small>{status}</small></header>
    <div className={s.messages}>
      {inHistory && <button type="button" disabled={loadingHistory} onClick={showRecent}>Voltar às mensagens recentes</button>}
      {older && <button type="button" disabled={loadingHistory} onClick={loadOlder}>{loadingHistory ? "Carregando…" : "Mensagens anteriores"}</button>}
      {!messages.length && <p className={s.muted}>Comece a conversa. Suas mensagens são privadas.</p>}
      {messages.map(m => { const own = ownMessage(m, userId, side); return <div className={s.bubble} key={m.id} data-own={own}>
        <span className="sr-only">{!own ? name : m.sender_user_id === userId ? "Você" : "Sua equipe"}: </span>{m.content}<small>{new Date(m.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}{own && m.read_at ? " · Lida" : ""}</small>
      </div>; })}
      <div ref={bottom} />
    </div>
    {error && <p role="alert">{error}</p>}
    <form className={s.composer} onSubmit={async event => {
      event.preventDefault();
      if (sending.current || loadingHistory || !content.trim()) return;
      sending.current = true;
      setPending(true);
      try {
        const result = await sendMessage(id, content);
        if (result.error) setError(result.error);
        else { setContent(""); setError(""); await showRecent(); }
      } catch { setError("Não foi possível enviar. Sua mensagem foi mantida para tentar novamente."); }
      finally { sending.current = false; setPending(false); }
    }}>
      <textarea value={content} onChange={e => setContent(e.target.value)} maxLength={4000} required aria-label="Sua mensagem" placeholder="Escreva uma mensagem…" />
      <button disabled={pending || loadingHistory} type="submit">{pending ? "Enviando…" : "Enviar"}</button>
    </form>
  </section>;
}
