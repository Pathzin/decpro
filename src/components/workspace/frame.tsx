"use client";
import {createContext,useContext,type ReactNode,type ComponentProps} from "react";
import {SessionBoundary} from "@/components/session-boundary";
import {Sidebar} from "@/components/sidebar";
import {logout} from "@/app/auth/actions";
import {PageHeader} from "@/components/ui/primitives";
import {ContextNavigation} from "./context-navigation";
const FrameContext=createContext(false);
export function WorkspaceDocument({children,...props}:ComponentProps<"main">){
 const Element=useContext(FrameContext)?"section":"main";
 return <Element {...props}>{children}</Element>;
}
type Identity={userId:string;fullName:string;organizationName:string};
export function WorkspaceFrame({userId,fullName,organizationName,children}:Identity&{children:ReactNode}){
 return <FrameContext.Provider value={true}><SessionBoundary key={userId} userId={userId}><div className="dashboard-shell" data-workspace-frame={userId}><Sidebar fullName={fullName} organizationName={organizationName}/><div className="dashboard-body"><header className="topbar"><span>{organizationName}</span><div className="profile"><div className="profile-copy"><strong>{fullName}</strong><span>Seu espaço DecPro</span></div><span className="avatar" aria-hidden="true">{fullName.charAt(0)}</span><form action={logout}><button className="text-button">Sair</button></form></div></header><main className="dashboard-content workspace-content"><ContextNavigation/>{children}</main></div></div></SessionBoundary></FrameContext.Provider>;
}
export function WorkspacePage({title,description,children,hideHeader=false,...identity}:Identity&{title:string;description:string;children:ReactNode;hideHeader?:boolean}){
 const framed=useContext(FrameContext),content=<>{!hideHeader&&<PageHeader title={title} description={description}/>}{children}</>;
 // The page header changes; the authorized layout owns the shared chrome.
 // Standalone render fixtures retain the same accessible shell.
 return framed?<SessionBoundary userId={identity.userId}>{content}</SessionBoundary>:<WorkspaceFrame {...identity}>{content}</WorkspaceFrame>;
}
