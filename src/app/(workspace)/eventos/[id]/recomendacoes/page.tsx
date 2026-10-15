import { categoryOptions } from "@/lib/marketplace/categories";
import Link from "next/link";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { getRecord } from "@/lib/workspace/queries";
import { WorkspaceShell } from "@/components/workspace/shell";
import { Recommendations } from "@/components/events/recommendations";
import { notFound } from "next/navigation";
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ categoria?: string }> }) {
  const workspace = await requireActiveWorkspace();
  const { id } = await params, { categoria } = await searchParams;
  const event = await getRecord(workspace, "events", id);
  const data = (await categoryOptions(workspace.supabase)).find(category => category.id === categoria);
  if (!data) notFound();
  return <WorkspaceShell workspace={workspace} title={`Encontrar profissional · ${data.name}`} description={String(event.name || "Evento")}><Link href={`/eventos/${id}?tab=checklist`} className="back-link">← Voltar ao evento</Link><Recommendations category={data.id} city={String(event.city || "")} state={String(event.state || "")} budget={String(event.expected_budget || "")} eventDate={String(event.event_date || "")} /></WorkspaceShell>;
}
