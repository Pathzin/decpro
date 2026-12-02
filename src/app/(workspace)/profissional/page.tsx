import Link from "next/link";
import {managedProvider} from "@/lib/marketplace/managed-provider";
import {Icon, type IconName} from "@/components/icon";
import s from "@/components/marketplace/dashboard.module.css";

const shortcuts: [string, string, string, IconName][] = [
  ["/profissional/conversas", "Mensagens", "Responda seus clientes", "chat"],
  ["/profissional/parcerias", "Parcerias", "Solicitações e parceiros", "clients"],
  ["/notificacoes", "Notificações", "Avisos da sua conta", "envelope"],
  ["/conta/privacidade", "Configurações", "Conta e privacidade", "settings"],
];

export default async function ProfessionalHome() {
  const w = await managedProvider(), p = w.provider;
  const status = !p ? "Perfil ainda não criado" : p.public_discovery ? "Publicado na busca pública" : "Ainda não publicado";
  const profileHref = w.organization ? "/perfil-publico" : "/profissional/perfil";
  return <div className={s.dashboard}>
    <header className={s.heading}>
      <div><h1>Olá, {w.fullName.split(/\s+/)[0]}</h1><p>Cuide da sua apresentação, dos clientes e das suas conexões.</p></div>
    </header>
    <section className={s.event} aria-labelledby="professional-profile-title">
      <div className={s.eventIntro}>
        <p className={s.eyebrow}>Seu perfil</p>
        <h2 id="professional-profile-title">{p?.company_name || p?.professional_name || "Seu perfil profissional"}</h2>
        <p className={s.countdown}>{status}</p>
      </div>
      <dl className={s.facts}>
        <div><dt><Icon name="clients"/>Profissional</dt><dd>{p?.professional_name || "A definir"}</dd></div>
        <div><dt><Icon name="pin"/>Cidade</dt><dd>{p?.city ? `${p.city}, ${p.state}` : "A definir"}</dd></div>
        <div><dt><Icon name="suppliers"/>Busca pública</dt><dd>{p?.public_discovery ? "Visível" : "Oculto"}</dd></div>
      </dl>
      <div className={s.eventActions}>
        <Link className={s.primaryAction} href={profileHref}>Editar perfil</Link>
        {p?.public_discovery && p.public_slug && <Link className={s.secondaryAction} href={`/p/${p.public_slug}`} target="_blank" rel="noopener noreferrer">Ver perfil público</Link>}
      </div>
    </section>
    <nav className={s.tools} aria-label="Atalhos">{shortcuts.map(([href, label, text, icon]) => <Link key={href} href={href}><Icon name={icon}/><span><strong>{label}</strong><small>{text}</small></span></Link>)}</nav>
  </div>;
}
