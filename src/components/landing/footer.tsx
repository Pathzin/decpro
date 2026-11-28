import Image from "next/image";
import Link from "next/link";
import { categoryVisuals } from "./category-visuals";
import s from "@/components/home/home.module.css";

export const landingSocialLinks = {
  instagram: "https://www.instagram.com/danizin07._/",
  whatsapp: "https://wa.me/5518996716753",
} as const;

const footerLabels: Record<string, string> = { photography: "Fotografia e vídeo" };

/* Forest footer: closing invitation, brand, link columns and legal line.
   The only dark surface of the page. Confirmed public channels only. */
export function LandingFooter() {
  return <footer className={s.footer}>
    <div className={s.container}>
      <div className={s.closing}>
        <div><h2>O seu próximo grande evento começa aqui.</h2><p>Crie sua conta gratuita e comece a planejar hoje.</p></div>
        <div className={s.actions}><Link href="/cadastro" className={`${s.button} ${s.buttonLight}`}>Começar agora</Link></div>
      </div>
      <div className={s.footerGrid}>
        <div className={s.footerBrand}>
          <Link href="/" aria-label="Romam — início"><Image src="/branding/logo-romam-lockup-white.png" alt="Romam" width={1104} height={267} style={{ height: 48, width: "auto" }}/></Link>
          <p>Fornecedores e planejamento para casamentos e eventos, em um só lugar.</p>
        </div>
        <nav aria-label="Descubra"><h2>Descubra</h2><a href="#categorias">Fornecedores</a><a href="#inspiracao">Inspiração</a><a href="#como-funciona">Como funciona</a></nav>
        <nav aria-label="Categorias"><h2>Categorias</h2>{categoryVisuals.map(group => <Link key={group.key} href={`/?${new URLSearchParams({ service: group.label })}#busca`} prefetch={false}>{footerLabels[group.key] || group.label}</Link>)}</nav>
        <nav aria-label="Seu Romam"><h2>Seu Romam</h2><Link href="/cadastro/cliente">Planejar meu evento</Link><Link href="/cadastro/decoradora">Para profissionais</Link><Link href="/entrar">Entrar</Link><Link href="/cadastro">Criar conta</Link></nav>
        <nav aria-label="Contato"><h2>Contato</h2>
          <a href={landingSocialLinks.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram do Romam (abre em nova aba)">Instagram</a>
          <a href={landingSocialLinks.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp do Romam: 18 99671-6753 (abre em nova aba)">WhatsApp</a>
        </nav>
      </div>
      <div className={s.footerLegal}>
        <small>© 2026 Romam. Todos os direitos reservados.</small>
        <nav aria-label="Informações legais"><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos de uso</Link></nav>
      </div>
      <p className={s.footerWord} aria-hidden="true">ROMAM</p>
    </div>
  </footer>;
}
