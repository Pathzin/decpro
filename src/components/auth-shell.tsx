import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";

export function AuthShell({ title, description, children, admin = false }: {
  title: string; description: string; children: ReactNode; admin?: boolean;
}) {
  return <main className={`auth-shell editorial-auth${admin ? " admin-auth" : ` mono-public`}`}><aside className="auth-story"><Link href="/" className="auth-story-brand"><Brand size="auth" priority mono={!admin}/></Link><div><p className="eyebrow">CADA DETALHE TEM UMA HISTÓRIA</p><h2>Grandes eventos nascem de grandes parcerias.</h2><p>Organização, talento e tranquilidade para transformar sonhos em experiências extraordinárias.</p></div><span>UM NOVO OLHAR PARA A SUA GESTÃO</span></aside><div className="auth-status-content"><Link href="/" className="auth-brand"><Brand size="auth" priority /></Link>
    <section className="auth-card"><p className="eyebrow">{admin ? "ADMINISTRAÇÃO" : "GESTÃO COM DELICADEZA"}</p>
      <h1>{title}</h1><p className="auth-description">{description}</p>{children}
    </section><p className="auth-footer">Cada detalhe faz parte de uma grande história.</p></div>
  </main>;
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link className="auth-link" href={href}>{children}</Link>;
}
