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

function FooterScrollwork({ right = false }: { right?: boolean }) {
  return <svg className={`${s.scrollwork} ${right ? s.scrollworkRight : ""}`} viewBox="0 0 160 320" fill="none" aria-hidden="true" focusable="false">
    <path d="M-8 10C73 32 1 92 29 146S13 232 68 272C89 288 112 295 148 298" stroke="url(#decpro-footer-gold)" strokeWidth="1.8"/>
    {[[-3,39,-25,.95],[17,84,-60,.8],[23,126,-28,.92],[26,167,-57,.8],[34,211,-36,.95],[56,253,-34,.8],[92,285,-30,.62]].map(([x,y,angle,scale], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      <path d="M0 0C9-13 8-36 27-46C49-58 67-40 59-25C55-17 42-17 40-26C43-22 51-25 48-32C43-43 28-33 25-23C20-9 11-4 0 0Z" fill="url(#decpro-footer-gold)"/>
      <path d="M0 0C9-13 23-33 43-37" stroke="var(--gold-soft)" strokeWidth=".7" opacity=".7"/>
      <path d="M0 0C-2-15-20-24-17-43C-14-59 0-66 8-58C14-52 9-43 2-46C7-47 7-54 2-54C-8-54-9-41-4-31C1-20 4-10 0 0Z" fill="url(#decpro-footer-gold)" opacity=".8"/>
    </g>)}
    <path d="M-9 44C47 69 86 33 62 13C44-1 35 21 50 24M30 191C65 202 100 180 88 159C77 142 61 157 70 168" stroke="url(#decpro-footer-gold)" strokeWidth="2"/>
    <g fill="var(--gold-soft)"><circle cx="63" cy="15" r="2"/><circle cx="88" cy="162" r="1.5"/><circle cx="145" cy="298" r="2"/></g>
  </svg>;
}

export function LandingFooter() {
  return <footer className={s.footer}>
    <svg className={`${s.curves} ${s.topFrame}`} viewBox="0 0 1920 44" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="decpro-footer-gold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--brown)"/><stop offset=".25" stopColor="var(--gold)"/><stop offset=".5" stopColor="var(--gold-soft)"/><stop offset=".7" stopColor="var(--accent-dark)"/><stop offset="1" stopColor="var(--gold-soft)"/></linearGradient>
        <filter id="decpro-footer-champagne" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values=".19 .64 .07 0 .38 .14 .48 .05 0 .25 .07 .25 .03 0 .10 0 0 0 1 0"/></filter>
        <g id="decpro-footer-fleur"><path d="M0-12C-3-6-8-3 0 6C8-3 3-6 0-12ZM-2 8C-17-7-24 4-9 7C-16 0-8 0-2 8ZM2 8C17-7 24 4 9 7C16 0 8 0 2 8Z" fill="url(#decpro-footer-gold)"/></g>
      </defs>
      <path d="M-10 3C260 43 540 26 930 28M990 28C1380 26 1660 43 1930 3M-10 12C280 49 560 32 930 32M990 32C1360 32 1640 49 1930 12"/>
      <use href="#decpro-footer-fleur" x="960" y="26"/>
    </svg>
    <svg className={`${s.curves} ${s.bottomFrame}`} viewBox="0 0 1920 32" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M-10 0C260 42 500 3 930 13M990 13C1420 3 1660 42 1930 0M-10 6C260 48 520 9 930 18M990 18C1400 9 1660 48 1930 6"/><use href="#decpro-footer-fleur" x="960" y="14"/></svg>
    <FooterScrollwork/><FooterScrollwork right/>
    <div className={s.content}><div className={s.brand}>
      <Link href="/" className={s.logo} aria-label="DecPro — início"><Image src="/branding/decpro-logo.png" alt="DecPro" width={1316} height={1195} sizes="(max-width: 700px) 104px, (max-width: 1000px) 130px, 168px"/></Link>
      <p className={s.tagline}>Boas parcerias para eventos<br/>extraordinários.</p></div>
      <nav className={s.navigation} aria-label="Links do rodapé"><a href="#categorias">Fornecedores</a><a href="#como-funciona">Como funciona</a><a href="#inspiracao">Inspiração</a><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos de uso</Link></nav>
      <div className={s.contact}><div className={s.socials} aria-label="Redes e contato"><a href={landingSocialLinks.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram do DecPro (abre em nova aba)"><InstagramIcon/></a><a href={landingSocialLinks.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp do DecPro: 18 99671-6753 (abre em nova aba)"><WhatsAppIcon/></a></div></div>
    </div>
    <div className={s.copyright}><small>© 2026 DecPro. Todos os direitos reservados.</small></div>
  </footer>;
}
