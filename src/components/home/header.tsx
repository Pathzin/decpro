"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Arrow } from "./icons";
import s from "./home.module.css";

const links = [
  { label: "Fornecedores", href: "/especialidades" },
  { label: "Como funciona", href: "/como-funciona" },
  { label: "Planejamento", href: "/planejamento" },
];
const proLink = { label: "Para fornecedores", href: "/para-fornecedores" };

/* Announcement bar + one-row header: brand, section navigation, actions.
   Search goes to the real results page (/buscar). "Fornecedores" opens the
   page with every specialty; the mobile sheet closes on Esc. */
export function HomeHeader() {
  const [sheet, setSheet] = useState(false), pathname = usePathname();
  // Public pages are static: the signed-in name comes from the local session, no server round trip.
  const [account, setAccount] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    // Loaded on demand so the Supabase client stays out of the home's initial JS.
    import("@/lib/supabase/browser").then(({ browserClient }) => browserClient().auth.getSession()).then(({ data }) => {
      const user = data.session?.user;
      if (live && user) setAccount(String(user.user_metadata?.full_name || "").trim().split(/\s+/)[0] || "Minha conta");
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const sheetButton = useRef<HTMLButtonElement>(null);
  const current = (href: string) => pathname === href || pathname?.startsWith(`${href}/`) ? "page" : undefined;
  useEffect(() => {
    if (!sheet) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setSheet(false); sheetButton.current?.focus(); } };
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.documentElement.style.overflow = ""; };
  }, [sheet]);

  return <>
    <p className={s.announce}>Profissionais verificados para casamentos, aniversários e eventos</p>
    <header className={s.header}>
      <div className={s.container}>
        <div className={s.headerTop}>
          <Link href="/" className={s.brand} aria-label="Romam — início">
            <Image src="/branding/logo-romam-monogram.png" alt="" width={434} height={287} className={s.brandMark}/>
            <Image src="/branding/logo-romam-wordmark.png" alt="Romam" width={1104} height={198} className={s.brandWord}/>
          </Link>
          <nav className={s.nav} aria-label="Navegação do site">
            {links.map(link => <Link key={link.href} href={link.href} aria-current={current(link.href)}>{link.label}</Link>)}
          </nav>
          <div className={s.headerActions}>
            <Link href="/buscar" prefetch={false} className={s.headerSearch} aria-label="Buscar fornecedores"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></Link>
            <a href={proLink.href} className={s.proLink}>{proLink.label}</a>
            <span className={s.actionsRule} aria-hidden="true"/>
            {account
              ? <Link href="/painel" prefetch={false} className={s.accountChip}><span className={s.accountAvatar} aria-hidden="true">{account[0].toUpperCase()}</span><span>Olá, {account}<small>Meu painel</small></span></Link>
              : <><Link href="/entrar" className={s.textAction}>Entrar</Link><Link href="/cadastro" className={s.button}>Criar conta</Link></>}
          </div>
          <button ref={sheetButton} type="button" className={s.menuButton} aria-expanded={sheet} aria-controls="menu-mobile" onClick={() => setSheet(true)}>Menu</button>
        </div>
      </div>

      {sheet && <div id="menu-mobile" className={s.sheet} role="dialog" aria-modal="true" aria-label="Menu">
        <div className={s.sheetTop}>
          <Image src="/branding/logo-romam-monogram.png" alt="Romam" width={434} height={287} className={s.brandMark}/>
          <button type="button" className={s.menuButton} style={{ display: "inline-flex" }} autoFocus onClick={() => { setSheet(false); sheetButton.current?.focus(); }}>Fechar</button>
        </div>
        <nav className={s.sheetNav} aria-label="Navegação móvel">
          {[...links, proLink, { label: "Dúvidas", href: "/#duvidas" }].map(link => <a key={link.href} href={link.href} onClick={() => setSheet(false)}>{link.label}<Arrow/></a>)}
        </nav>
        <div className={s.sheetActions}>
          {account
            ? <Link href="/painel" prefetch={false} className={s.button} onClick={() => setSheet(false)}>Ir para o meu painel</Link>
            : <><Link href="/cadastro" className={s.button} onClick={() => setSheet(false)}>Criar conta</Link>
              <Link href="/entrar" className={`${s.button} ${s.buttonOutline}`} onClick={() => setSheet(false)}>Entrar</Link></>}
        </div>
      </div>}
    </header>
  </>;
}
