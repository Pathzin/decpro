import Image from "next/image";
import Link from "next/link";
import s from "./footer.module.css";

export const landingSocialLinks = {
  instagram: "https://www.instagram.com/danizin07._/",
  whatsapp: "https://wa.me/5518996716753",
} as const;

function InstagramIcon() {
  return <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>;
}
function WhatsAppIcon() {
  return <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 11.5a9 9 0 0 1-13.4 7.9L3 21l1.5-4.7A9 9 0 1 1 21 11.5Z"/><path d="m8.1 7.2 1.5-.2 1.1 2.5-1 1.1c.9 1.7 1.8 2.6 3.5 3.5l1.1-1 2.5 1.1-.2 1.5c-.1 1-1.3 1.5-2.3 1.2-4-1.1-6.8-3.9-7.9-7.9-.3-1 .2-2.2 1.2-2.3Z"/></svg>;
}

export function LandingFooter() {
  return <footer className={s.footer}>
    <svg className={s.curves} viewBox="0 0 1920 520" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs><filter id="decpro-footer-champagne" colorInterpolationFilters="sRGB"><feFlood floodColor="var(--gold-soft)"/><feComposite in2="SourceAlpha" operator="in"/></filter></defs>
      <path className={s.topCurve} d="M-10 28C135 61 260 60 500 60H1420C1660 60 1790 61 1930 28"/>
      <path className={s.bottomCurve} d="M-20 420Q960 575 1940 420"/>
    </svg>
    <span className={s.botanical} aria-hidden="true"/>
    <div className={s.content}><div className={s.brand}>
      <Link href="/" className={s.logo} aria-label="DecPro — início"><Image src="/branding/decpro-logo.png" alt="DecPro" width={1316} height={1195} sizes="(max-width: 700px) 132px, (max-width: 1000px) 190px, 230px"/></Link>
      <p className={s.tagline}>Boas parcerias para eventos<br/>extraordinários.</p></div>
      <nav className={s.navigation} aria-label="Links do rodapé"><a href="#categorias">Fornecedores</a><a href="#como-funciona">Como funciona</a><a href="#inspiracao">Inspiração</a><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos de uso</Link></nav>
      <div className={s.contact}><div className={s.socials} aria-label="Redes e contato"><a href={landingSocialLinks.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram do DecPro (abre em nova aba)"><InstagramIcon/></a><a href={landingSocialLinks.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp do DecPro: 18 99671-6753 (abre em nova aba)"><WhatsAppIcon/></a></div></div>
    </div>
    <div className={s.copyright}><small>© 2026 DecPro. Todos os direitos reservados.</small></div>
  </footer>;
}
