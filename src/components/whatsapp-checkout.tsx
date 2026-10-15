"use client";

import { useRouter } from "next/navigation";

export function WhatsAppCheckout({ url, className, disabled = false, label = "Fechar no WhatsApp →" }: { url: string | null; className?: string; disabled?: boolean; label?: string }) {
  const router = useRouter();
  return <a className={className} href={url || undefined} target="_blank" rel="noopener noreferrer" aria-disabled={disabled || !url} onClick={event => {
    if (disabled || !url) { event.preventDefault(); return; }
    // Let the native link open the new tab before navigating this one.
    setTimeout(() => router.replace("/aguardando-liberacao"), 0);
  }}><svg width="29" height="29" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ marginRight: 15, flexShrink: 0 }}><path d="M21 11.7a9 9 0 0 1-13.4 7.8L3 21l1.5-4.5A9 9 0 1 1 21 11.7Z" fill="#25D366" stroke="white" strokeWidth="1.4" /><path d="M8 7.5c-.6.2-1 1-.8 1.8.7 3 2.7 5 5.7 5.9.9.3 1.8-.2 2.1-.9l.4-1-2.3-1.1-.8.9a7 7 0 0 1-3.2-3.2l.8-.8-1-2.2-.9.6Z" fill="white" /></svg>{label}</a>;
}
