import Link from "next/link";
import Image from "next/image";
import { LandingMenu } from "./menu";
import s from "@/app/landing.module.css";

export const landingLinks = [
  { label: "Fornecedores", href: "#categorias" },
  { label: "Como funciona", href: "#como-funciona" },
  { label: "Inspiração", href: "#inspiracao" },
];

export function LandingHeader() {
  return <>
    <a href="#conteudo" className={s.skipLink}>Ir para o conteúdo</a>
    <header className={s.header}>
      <div className={s.navPanel}>
        <Link href="/" className={s.logo} aria-label="Romam — início"><Image src="/branding/logo-romam-logo-stacked.png" alt="Romam" width={1104} height={576} sizes="90px" /></Link>
        <nav className={s.desktopNav} aria-label="Navegação do site">{landingLinks.map(link => <a key={link.href} href={link.href}>{link.label}{link.href === "#categorias" && <span className={s.chevron} aria-hidden="true">⌄</span>}</a>)}</nav>
      </div>
      <div className={s.headerActions}><Link className={s.loginLink} href="/entrar">Entrar</Link><Link className={s.headerCta} href="/cadastro">Criar conta <span aria-hidden="true">→</span></Link></div>
      <LandingMenu links={landingLinks}/>
    </header>
  </>;
}
