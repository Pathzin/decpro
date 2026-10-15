import type {ReactNode} from "react";
import type {Workspace} from "@/lib/workspace/queries";
import {WorkspacePage} from "./frame";
export function WorkspaceShell({workspace,title,description,children,hideHeader=false}:{workspace:Workspace;title:string;description:string;children:ReactNode;hideHeader?:boolean}){
 return <WorkspacePage userId={workspace.user.id} fullName={workspace.fullName} organizationName={workspace.organization.name} title={title} description={description} hideHeader={hideHeader}>{children}</WorkspacePage>;
}
