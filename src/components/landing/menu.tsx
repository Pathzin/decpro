"use client";
import { useRef } from "react";
import Link from "next/link";
import s from "@/app/landing.module.css";

export function LandingMenu({ links }: { links: { label: string; href: string }[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  function close() { if (menu.current) menu.current.open = false; }
  return <details ref={menu} className={s.mobileMenu} onKeyDown={event => {
    if (event.key === "Escape") { close(); menu.current?.querySelector("summary")?.focus(); }
  }}>
    <summary aria-label="Abrir menu de navegação"><span aria-hidden="true">☰</span><span>Menu</span></summary>
    <nav aria-label="Navegação móvel">{links.map(link => <a key={link.href} href={link.href} onClick={close}>{link.label}</a>)}<Link href="/entrar" onClick={close}>Entrar</Link><Link href="/cadastro" onClick={close}>Criar conta →</Link></nav>
  </details>;
}
