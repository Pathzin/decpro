"use client";
import { createContext,useContext,useEffect, useRef, useState, type ReactNode } from "react";
import { browserClient } from "@/lib/supabase/browser";
// Broadcast carries only an identity marker, never a token or private data.
// Every resulting document request is authorized again by the server.
const SessionContext=createContext<string|null|undefined>(undefined);
export function SessionBoundary({userId, children}: {userId: string | null; children?: ReactNode}) {
  const parent=useContext(SessionContext);
  const mismatch=parent!==undefined&&parent!==userId;
  const [blocked,setBlocked] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    // One listener set per identity tree. Nested guarded pages reuse it.
    if(parent===userId)return;
    const client = browserClient();
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("decpro-session");
    let disposed = false, leaving = false, checking=false;
    const discard = () => {
      if (disposed || leaving || !userId) return;
      leaving = true;
      if (container.current) container.current.style.visibility = "hidden";
      setBlocked(true);
      void client.removeAllChannels();
      // Full document navigation discards Router Cache, contexts and closures.
      window.location.replace("/entrar");
    };
    channel?.postMessage({userId});
    if (channel) channel.onmessage = event => {
      if (event.data && "userId" in event.data && event.data.userId !== userId) discard();
    };
    const {data:listener} = client.auth.onAuthStateChange((_event,session)=>{
      if (session?.user.id !== userId && userId) discard();
    });
    // A restored page or a cookie changed outside this tab must not retain data.
    const verify = async () => {
      if (!userId || disposed || leaving || checking || document.visibilityState === "hidden") return;
      checking=true;
      try{const {data,error} = await client.auth.getUser();if (!disposed && (error || data.user?.id !== userId)) discard();}
      catch{discard();}finally{checking=false;}
    };
    const visible = () => { void verify(); };
    document.addEventListener("visibilitychange",visible);
    window.addEventListener("focus",visible);
    window.addEventListener("pageshow",visible);
    return ()=>{disposed=true;channel?.close();listener.subscription.unsubscribe();document.removeEventListener("visibilitychange",visible);window.removeEventListener("focus",visible);window.removeEventListener("pageshow",visible);};
  },[userId,parent]);
  return <SessionContext.Provider value={userId}>{(blocked||mismatch)&&<p role="status" className="session-transition">Atualizando sua sessão…</p>}<div style={{display:"contents"}} ref={container} hidden={blocked||mismatch}>{children}</div></SessionContext.Provider>;
}
