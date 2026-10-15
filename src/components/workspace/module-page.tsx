import { requireActiveWorkspace } from "@/lib/workspace/access";
import { definitions, type Resource } from "@/lib/workspace/catalog";
import { WorkspaceShell } from "./shell";
import { Collection, type Search } from "./collection";
export async function ModulePage({ resource, searchParams }: { resource: Resource; searchParams: Promise<Search> }) {
  const workspace = await requireActiveWorkspace();
  const definition = definitions[resource];
  return <WorkspaceShell workspace={workspace} title={definition.title} description={definition.description}><Collection workspace={workspace} resource={resource} search={await searchParams} hideHeading /></WorkspaceShell>;
}
