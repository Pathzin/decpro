import {resolveCategoryCapabilities} from "@/lib/category-access";
import type {ReactNode} from "react";
import {requireIdentity,getWorkspace} from "@/lib/auth";
import {accountType} from "@/lib/marketplace/account";
import {WorkspaceFrame} from "@/components/workspace/frame";
import {SessionBoundary} from "@/components/session-boundary";
export default async function WorkspaceLayout({children}:{children:ReactNode}){
 const identity=await requireIdentity(),type=await accountType(identity.supabase,identity.user.id);
 // Shared notifications retain access for authenticated clients and
 // independent providers. Each operational page still asserts its own guard.
 if(type==="client"||type==="provider")return <SessionBoundary userId={identity.user.id}>{children}</SessionBoundary>;
 const w=await getWorkspace();
 // Independent providers keep their existing authorized professional layout.
 // Organization users share one header/sidebar across all workspace modules.
 if(!w.organization||w.organization.status!=="active")return <SessionBoundary userId={identity.user.id}>{children}</SessionBoundary>;
 const categoryConfig=await resolveCategoryCapabilities(w.supabase,w.organization.id);
 return <WorkspaceFrame categoryConfig={categoryConfig} userId={w.user.id} fullName={w.fullName} organizationName={w.organization.name} manager={w.manager}>{children}</WorkspaceFrame>;
}
