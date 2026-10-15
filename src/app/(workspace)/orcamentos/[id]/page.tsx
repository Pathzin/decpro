import Link from "next/link";
import { redirect } from "next/navigation";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { getRecord, relationOptions } from "@/lib/workspace/queries";
import { day, money, label } from "@/lib/workspace/catalog";
import { WorkspaceShell } from "@/components/workspace/shell";
import { Collection, type Search } from "@/components/workspace/collection";
import { RecordForm, DeleteForm } from "@/components/workspace/record-form";
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const workspace = await requireActiveWorkspace(), { id } = await params;
  const search = await searchParams;
  const row = await getRecord(workspace, "quotes", id);
  if (row.is_commercial) redirect(`/comercial/propostas/${id}`);
  const event = await getRecord(workspace, "events", String(row.event_id));
  return <WorkspaceShell workspace={workspace} title={String(row.title)} description={`${event.name} · ${label(row.status)}`}><Link href="/orcamentos" className="back-link">← Todos os orçamentos</Link><section className="detail-section"><h2>Resumo da proposta</h2><dl className="financial-summary"><div><dt>Subtotal</dt><dd>{money(row.subtotal)}</dd></div><div><dt>Desconto</dt><dd>{money(row.discount)}</dd></div><div><dt>Total</dt><dd>{money(row.total)}</dd></div><div><dt>Validade</dt><dd>{day(row.expires_on)}</dd></div></dl><p>{row.notes}</p><Link href={`/orcamentos/${id}/apresentacao`} className="outline-button">Versão para apresentação →</Link></section><details className="progressive-section"><summary>Editar proposta</summary><RecordForm resource="quotes" row={row} options={await relationOptions(workspace, "quotes", [row])} /><DeleteForm resource="quotes" id={id} /></details><Collection workspace={workspace} search={search} resource="quote_items" preset={{ quote_id: id }} /></WorkspaceShell>;
}
