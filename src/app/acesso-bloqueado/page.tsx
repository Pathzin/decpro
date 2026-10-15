import {SessionBoundary} from "@/components/session-boundary";
import { requireWorkspacePage } from "@/lib/auth";
import { WorkspaceStatus } from "@/components/workspace-status";

export default async function BlockedPage() {
  const { organization, user } = await requireWorkspacePage("/acesso-bloqueado");
  return <SessionBoundary key={user.id} userId={user.id}><WorkspaceStatus blocked organizationName={organization!.name} /></SessionBoundary>;
}
