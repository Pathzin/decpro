import {WorkspaceDocument} from "@/components/workspace/frame";
import { pagedRecords } from "@/lib/workspace/pagination";
import { Brand } from "@/components/brand";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { getRecord } from "@/lib/workspace/queries";
import { money, day } from "@/lib/workspace/catalog";
import { PrintButton } from "@/components/workspace/print-button";
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string,string | undefined>> }) {
  const workspace = await requireActiveWorkspace(), { id } = await params;
  const quote = await getRecord(workspace, "quotes", id);
  if (quote.is_commercial) redirect(`/comercial/propostas/${id}`);
  const event = await getRecord(workspace, "events", String(quote.event_id));
  const {rows:items,total,page,pageSize} = await pagedRecords(workspace,"quote_items",await searchParams,{field:"quote_id",id});
  return <WorkspaceDocument className="proposal-page"><div className="proposal-toolbar"><Link href={`/orcamentos/${id}`}>← Voltar à proposta</Link><PrintButton href={`/orcamentos/${id}/imprimir`} /></div><header><Brand /><p>{workspace.organization.name}</p><h1>{quote.title}</h1><p>{event.principal_name} · {day(event.event_date)} · {event.venue}</p></header><table><thead><tr><th>Descrição</th><th>Qtd.</th><th>Unitário</th><th>Total</th></tr></thead><tbody>{items.map(item => <tr key={item.id}><td>{item.description}</td><td>{item.quantity}</td><td>{money(item.unit_price)}</td><td>{money(item.total)}</td></tr>)}</tbody></table>{total>pageSize && <nav className="pagination" aria-label="Itens da proposta">{[page-1,page,page+1].filter(value => value>=1 && value<=Math.ceil(total/pageSize)).map(value => <Link key={value} href={`?page_quote_items=${value}`}>{value}</Link>)}<span>Itens da página {page} de {Math.ceil(total/pageSize)}; totais da proposta completa.</span></nav>}<dl><div><dt>Subtotal</dt><dd>{money(quote.subtotal)}</dd></div><div><dt>Desconto</dt><dd>{money(quote.discount)}</dd></div><div><dt>Total da proposta</dt><dd>{money(quote.total)}</dd></div></dl><p>Validade: {day(quote.expires_on)}</p><p>{quote.notes}</p><footer>Preparado com cuidado por {workspace.fullName}.</footer></WorkspaceDocument>;
}
