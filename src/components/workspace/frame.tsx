"use client";
import {createContext,useContext,type ReactNode,type ComponentProps} from "react";
import {SessionBoundary} from "@/components/session-boundary";
import {getNavigationForRole} from "@/lib/portal-navigation";
import {managerRoutes} from "@/lib/workspace/manager-routes";
import type {CategoryCapabilities} from "@/lib/category-capabilities";
import {MobilePortalHeader,MobileQuickGrid} from "@/components/ui/mobile-portal";
import {Sidebar} from "@/components/sidebar";
import {logout} from "@/app/auth/actions";
import {PageHeader} from "@/components/ui/primitives";
import {ContextNavigation} from "./context-navigation";
import {MessageInboxLive} from "@/components/marketplace/message-inbox-live";
const FrameContext=createContext(false);
export function WorkspaceDocument({children,...props}:ComponentProps<"main">){
 const Element=useContext(FrameContext)?"section":"main";
 return <Element {...props}>{children}</Element>;
}
type Identity={userId:string;fullName:string;organizationName:string;categoryConfig?:CategoryCapabilities};
export function WorkspaceFrame({userId,fullName,organizationName,categoryConfig,manager=true,children}:Identity&{manager?:boolean;children:ReactNode}){
 const navigation=getNavigationForRole("workspace",categoryConfig).filter(item=>manager||!managerRoutes.includes(item.href));
 return <FrameContext.Provider value={true}><SessionBoundary key={userId} userId={userId}><MessageInboxLive key={userId} userId={userId}><div className="dashboard-shell" data-workspace-frame={userId}><Sidebar fullName={fullName} organizationName={organizationName} items={navigation}/><div className="dashboard-body"><MobilePortalHeader home="/dashboard" items={navigation}/><header className="topbar"><span>{organizationName}</span><div className="profile"><div className="profile-copy"><strong>{fullName}</strong><span>Seu espaço Romam</span></div><span className="avatar" aria-hidden="true">{fullName.charAt(0)}</span><form action={logout}><button className="text-button">Sair</button></form></div></header><main className="dashboard-content workspace-content"><MobileQuickGrid home="/dashboard" items={navigation}/><ContextNavigation/>{children}</main></div></div></MessageInboxLive></SessionBoundary></FrameContext.Provider>;
}
export function WorkspacePage({title,description,children,hideHeader=false,...identity}:Identity&{title:string;description:string;children:ReactNode;hideHeader?:boolean}){
 const framed=useContext(FrameContext),content=<>{!hideHeader&&<PageHeader title={title} description={description}/>}{children}</>;
 // The page header changes; the authorized layout owns the shared chrome.
 // Standalone render fixtures retain the same accessible shell.
 return framed?<SessionBoundary userId={identity.userId}>{content}</SessionBoundary>:<WorkspaceFrame {...identity}>{content}</WorkspaceFrame>;
}
