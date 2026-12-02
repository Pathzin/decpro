import {resolveCategoryCapabilities} from "@/lib/category-access";
import {getNavigationForRole} from "@/lib/portal-navigation";
import {MobilePortalHeader,MobileQuickGrid} from "@/components/ui/mobile-portal";
import {SessionBoundary} from "@/components/session-boundary";
import {ProfessionalNavigation} from "@/components/marketplace/professional-navigation";
import {WorkspaceShell} from "@/components/workspace/shell";
import type { ReactNode } from "react";
import Link from "next/link";
import { providerIdentity } from "@/lib/marketplace/provider-access";
import { logout } from "@/app/auth/actions";
import {MessageInboxLive} from "@/components/marketplace/message-inbox-live";
import { Brand } from "@/components/brand";
import s from "@/components/marketplace/portal.module.css";

export default async function ProfessionalLayout({ children }: { children: ReactNode }) {
 const w = await providerIdentity();
 const config=await resolveCategoryCapabilities(w.supabase,w.organization?.id||null),items=getNavigationForRole("provider",config);
 const navigation = <div><ProfessionalNavigation config={config}/>
  <form action={logout}><button className={s.logout}>Sair</button></form>
 </div>;
 if(w.organization)return <WorkspaceShell workspace={{...w,organization:w.organization}} title="Rede profissional" description="Seu perfil e conexões no Romam." hideHeader>{children}</WorkspaceShell>;
 return <SessionBoundary key={w.user.id} userId={w.user.id}><MessageInboxLive key={w.user.id} userId={w.user.id}><main className={s.main}>
  <MobilePortalHeader home="/profissional" items={items}/><MobileQuickGrid home="/profissional" items={items}/><header className={s.professionalHeader}>
   <Link href="/profissional" aria-label="Romam — área profissional"><Brand size="compact"/></Link><strong>{w.fullName}</strong>
   <div className={s.professionalDesktopNav}>{navigation}</div><details className={s.professionalMenu}><summary>Menu</summary>{navigation}</details>
  </header>{children}
 </main></MessageInboxLive></SessionBoundary>;
}
