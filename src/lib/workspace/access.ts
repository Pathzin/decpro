import "server-only";
import { redirect } from "next/navigation";
import { getWorkspace, workspacePath } from "@/lib/auth";

export async function requireManagerWorkspace() {
  const workspace = await requireActiveWorkspace();
  if (!workspace.manager) redirect("/dashboard");
  return workspace;
}

export async function requireActiveWorkspace() {
  const workspace = await getWorkspace();
  if (!workspace.organization || workspace.organization.status !== "active") redirect(workspacePath(workspace.organization));
  return { ...workspace, organization: workspace.organization };
}
