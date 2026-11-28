"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Arrow } from "./icons";
import s from "./home.module.css";

export type HomeNavCategory = { label: string; href: string; photo: string };

const links = [
  { label: "Inspiração", href: "#inspiracao" },
  { label: "Como funciona", href: "#como-funciona" },
  { label: "Planejamento", href: "#ecossistema" },
  { label: "Para profissionais", href: "#profissionais" },
];

/* Announcement bar + centred brand header with a second navigation row.
   The suppliers menu opens a category panel; Esc closes and returns focus. */
export function HomeHeader({ categories }: { categories: HomeNavCategory[] }) {
  const [menu, setMenu] = useState(false), [sheet, setSheet] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null), sheetButton = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu && !sheet) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (menu) { setMenu(false); menuButton.current?.focus(); }
      if (sheet) { setSheet(false); sheetButton.current?.focus(); }
    };
    const onDown = (event: MouseEvent) => { if (menu && !panel.current?.contains(event.target as Node) && !menuButton.current?.contains(event.target as Node)) setMenu(false); };
    document.addEventListener("keydown", onKey); document.addEventListener("mousedown", onDown);
    if (sheet) document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); document.documentElement.style.overflow = ""; };
  }, [menu, sheet]);

  return <>
    <p className={s.announce}>Profissionais para casamentos, aniversários e eventos · <a href="#busca">Busque na sua cidade</a></p>
    <header className={s.header}>
      <div className={s.container}>
        <div className={s.headerTop}>
          <a href="#busca" className={s.headerSearch}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>Buscar fornecedores</a>
          <Link href="/" className={s.brand} aria-label="Romam — início">
            <Image src="/branding/logo-romam-monogram.png" alt="" width={434} height={287} className={s.brandMark}/>
            <Image src="/branding/logo-romam-wordmark.png" alt="Romam" width={1104} height={198} className={s.brandWord}/>
          </Link>
          <div className={s.headerActions}>
            <Link href="/entrar" className={s.textAction}>Entrar</Link>
            <Link href="/cadastro" className={s.button}>Criar conta</Link>
          </div>
          <button ref={sheetButton} type="button" className={s.menuButton} aria-expanded={sheet} aria-controls="menu-mobile" onClick={() => setSheet(true)}>Menu</button>
        </div>
        <nav className={s.nav} aria-label="Navegação do site">
          <button ref={menuButton} type="button" aria-expanded={menu} aria-controls="menu-fornecedores" onClick={() => setMenu(open => !open)}>Fornecedores <span className={s.caret} aria-hidden="true"/></button>
          {links.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}
        </nav>
      </div>

      {menu && <div ref={panel} id="menu-fornecedores" className={s.dropdown} role="region" aria-label="Fornecedores por categoria">
        <div className={s.container}>
          <ul className={s.dropdownGrid}>{categories.map(category => <li key={category.href}>
            <Link href={category.href} prefetch={false} onClick={() => setMenu(false)}><span className={s.photo}><Image src={`/images/home/${category.photo}.webp`} alt="" fill sizes="44px"/></span>{category.label}</Link>
          </li>)}</ul>
          <div className={s.dropdownFoot}><span>Todos os profissionais, com portfólio e avaliações.</span><Link href="/cliente/explorar" prefetch={false} className={s.link} onClick={() => setMenu(false)}>Explorar fornecedores<Arrow/></Link></div>
        </div>
      </div>}

      {sheet && <div id="menu-mobile" className={s.sheet} role="dialog" aria-modal="true" aria-label="Menu">
        <div className={s.sheetTop}>
          <Image src="/branding/logo-romam-monogram.png" alt="Romam" width={434} height={287} className={s.brandMark}/>
          <button type="button" className={s.menuButton} style={{ display: "inline-flex" }} autoFocus onClick={() => { setSheet(false); sheetButton.current?.focus(); }}>Fechar</button>
        </div>
        <nav className={s.sheetNav} aria-label="Navegação móvel">
          {[{ label: "Fornecedores", href: "#categorias" }, ...links, { label: "Dúvidas", href: "#duvidas" }].map(link => <a key={link.href} href={link.href} onClick={() => setSheet(false)}>{link.label}<Arrow/></a>)}
        </nav>
        <div className={s.sheetActions}>
          <Link href="/cadastro" className={s.button} onClick={() => setSheet(false)}>Criar conta</Link>
          <Link href="/entrar" className={`${s.button} ${s.buttonOutline}`} onClick={() => setSheet(false)}>Entrar</Link>
        </div>
      </div>}
    </header>
  </>;
}
