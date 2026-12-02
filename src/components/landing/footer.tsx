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
/** `closing={false}` hides the sign-up band on pages that already end with their own call. */
export function LandingFooter({ closing = true }: { closing?: boolean }) {
  return <footer className={s.footer}>
    <div className={s.container}>
      {closing && <div className={s.closing}>
        <div><h2>O seu próximo grande evento começa aqui.</h2><p>Crie sua conta gratuita e comece a planejar hoje.</p></div>
        <div className={s.actions}><Link href="/cadastro" className={`${s.button} ${s.buttonLight}`}>Começar agora</Link></div>
      </div>}
      <div className={s.footerGrid}>
        <div className={s.footerBrand}>
          <Link href="/" aria-label="Romam — início"><Image src="/branding/logo-romam-lockup-white.png" alt="Romam" width={1104} height={267} style={{ height: 40, width: "auto" }}/></Link>
          <p>Fornecedores e planejamento para casamentos e eventos, em um só lugar.</p>
          <nav aria-label="Contato" className={s.footerSocial}>
            <a href={landingSocialLinks.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram do Romam (abre em nova aba)">Instagram</a>
            <a href={landingSocialLinks.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp do Romam: 18 99671-6753 (abre em nova aba)">WhatsApp</a>
          </nav>
        </div>
        <nav aria-label="Descubra"><h2>Descubra</h2><Link href="/#categorias">Fornecedores</Link><Link href="/como-funciona">Como funciona</Link><Link href="/para-fornecedores">Para fornecedores</Link></nav>
        <nav aria-label="Categorias" className={s.footerCategories}><h2>Categorias</h2>{categoryVisuals.map(group => <Link key={group.key} href={`/especialidades/${group.key}`} prefetch={false}>{footerLabels[group.key] || group.label}</Link>)}</nav>
        <nav aria-label="Seu Romam"><h2>Seu Romam</h2><Link href="/cadastro/cliente">Planejar meu evento</Link><Link href="/entrar">Entrar</Link><Link href="/cadastro">Criar conta</Link></nav>
      </div>
      <div className={s.footerLegal}>
        <small>© 2026 Romam. Todos os direitos reservados.</small>
        <nav aria-label="Informações legais"><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos de uso</Link></nav>
      </div>
      <p className={s.footerWord} aria-hidden="true">ROMAM</p>
    </div>
  </footer>;
}
