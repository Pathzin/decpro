import {SessionBoundary} from "@/components/session-boundary";
import {ProfessionalNavigation} from "@/components/marketplace/professional-navigation";
import {WorkspaceShell} from "@/components/workspace/shell";
import type { ReactNode } from "react";
import Link from "next/link";
import { providerIdentity } from "@/lib/marketplace/provider-access";
import { logout } from "@/app/auth/actions";
import { Brand } from "@/components/brand";
import s from "@/components/marketplace/portal.module.css";

export default async function ProfessionalLayout({ children }: { children: ReactNode }) {
 const w = await providerIdentity();
 const navigation = <div><ProfessionalNavigation/>
  <form action={logout}><button className={s.logout}>Sair</button></form>
 </div>;
 if(w.organization)return <WorkspaceShell workspace={{...w,organization:w.organization}} title="Rede profissional" description="Seu perfil e conexões no DecPro.">{children}</WorkspaceShell>;
 return <SessionBoundary key={w.user.id} userId={w.user.id}><main className={s.main}>
  <header className={s.professionalHeader}>
   <Link href="/profissional" aria-label="DecPro — área profissional"><Brand size="compact"/></Link><strong>{w.fullName}</strong>
   <div className={s.professionalDesktopNav}>{navigation}</div><details className={s.professionalMenu}><summary>Menu</summary>{navigation}</details>
  </header>{children}
 </main></SessionBoundary>;
}
