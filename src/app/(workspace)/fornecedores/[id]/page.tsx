import Link from "next/link";
import Image from "next/image";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { getRecord, imageUrl, relationOptions } from "@/lib/workspace/queries";
import { WorkspaceShell } from "@/components/workspace/shell";
import { Collection, type Search } from "@/components/workspace/collection";
import { supplierWhatsappUrl } from "@/lib/workspace/catalog";
import { RecordForm, DeleteForm } from "@/components/workspace/record-form";
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const workspace = await requireActiveWorkspace(), { id } = await params;
  const row = await getRecord(workspace, "suppliers", id);
  const search = await searchParams;
  const photo = await imageUrl(workspace, row.cover_path), whatsapp = supplierWhatsappUrl(row.whatsapp);
  return <WorkspaceShell workspace={workspace} title={String(row.name)} description={`${row.category} · ${row.city} / ${row.state}`}><Link href="/fornecedores" className="back-link">← Todos os fornecedores</Link><section className="detail-section supplier-detail">{photo && <Image unoptimized width={1200} height={460} src={photo} alt={String(row.name)} className="supplier-cover" />}<h2>Sobre este parceiro</h2><p>{row.description || "Sem descrição cadastrada."}</p><dl className="detail-grid">{["phone", "email", "address", "notes"].map((key, index) => <div key={key}><dt>{["Telefone", "E-mail", "Endereço", "Observações"][index]}</dt><dd>{row[key] || "—"}</dd></div>)}</dl><div className="detail-links">{whatsapp && <a className="outline-button" href={whatsapp} target="_blank" rel="noopener noreferrer">Abrir WhatsApp →</a>}{/^https:\/\//i.test(String(row.website || "")) && <a className="outline-button" href={String(row.website)} target="_blank" rel="noopener noreferrer">Site →</a>}{row.instagram && <a className="outline-button" href={`https://www.instagram.com/${encodeURIComponent(String(row.instagram).replace(/^@/, ""))}/`} target="_blank" rel="noopener noreferrer">Instagram →</a>}</div></section><details className="progressive-section"><summary>Editar fornecedor</summary><RecordForm resource="suppliers" row={row} options={await relationOptions(workspace, "suppliers")} /><DeleteForm resource="suppliers" id={id} /></details><Collection workspace={workspace} search={search} resource="supplier_catalog_items" preset={{ supplier_id: id }} /><details className="progressive-section"><summary>Eventos e solicitações</summary><Collection workspace={workspace} search={search} resource="event_suppliers" preset={{ supplier_id: id }} /><Collection workspace={workspace} search={search} resource="supplier_requests" preset={{ supplier_id: id }} /></details></WorkspaceShell>;
}
