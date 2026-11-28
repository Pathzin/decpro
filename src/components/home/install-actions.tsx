"use client";
import { useEffect, useState } from "react";
import s from "./home.module.css";

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
type Mode = "unknown" | "installed" | "prompt" | "ios" | "android" | "desktop";

/* Install the Romam web app (PWA). Chrome/Edge/Android offer a native prompt;
   iPhone needs the Share → "Adicionar à Tela de Início" steps; on a computer the
   QR code beside this block opens the site on the phone. Server render shows a
   neutral line so hydration never mismatches. */
export function InstallActions() {
  const [mode, setMode] = useState<Mode>("unknown");
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const ua = navigator.userAgent;
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const mobile = ios || /Android|Mobile/i.test(ua);
    const initial: Mode = standalone ? "installed" : ios ? "ios" : mobile ? "android" : "desktop";
    const frame = window.requestAnimationFrame(() => setMode(initial));
    const ready = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); setMode("prompt"); };
    const installed = () => { setEvent(null); setMode("installed"); };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", installed);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener("beforeinstallprompt", ready); window.removeEventListener("appinstalled", installed); };
  }, []);

  async function install() {
    if (!event) return;
    try {
      await event.prompt();
      const result = await event.userChoice;
      setMessage(result.outcome === "accepted" ? "Pronto! O Romam foi adicionado ao seu celular." : "Tudo bem. Você pode instalar depois pelo menu do navegador.");
      setEvent(null);
      if (result.outcome === "accepted") setMode("installed");
    } catch {
      setMessage("Use a opção “Instalar app” no menu do navegador.");
    }
  }

  return <div className={s.appActions} data-mode={mode}>
    {mode === "installed" && <p className={s.appNote}>O app do Romam já está instalado neste aparelho.</p>}
    {mode === "prompt" && <button type="button" className={s.button} onClick={install}>Instalar o app</button>}
    {mode === "ios" && <ol className={s.appSteps}>
      <li><span>Toque no botão <strong>Compartilhar</strong> do Safari, na barra inferior.</span></li>
      <li><span>Escolha <strong>Adicionar à Tela de Início</strong>.</span></li>
      <li><span>Toque em <strong>Adicionar</strong>. Pronto, o Romam fica junto dos seus apps.</span></li>
    </ol>}
    {mode === "android" && <ol className={s.appSteps}>
      <li><span>Abra o menu do navegador, nos <strong>três pontinhos</strong> do canto.</span></li>
      <li><span>Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</span></li>
    </ol>}
    {mode === "desktop" && <p className={s.appNote}>Aponte a câmera do celular para o código QR e instale o app pelo navegador do telefone.</p>}
    {mode === "unknown" && <p className={s.appNote}>Disponível para iPhone e Android, direto pelo navegador.</p>}
    {message && <p className={s.appNote} role="status">{message}</p>}
  </div>;
}
