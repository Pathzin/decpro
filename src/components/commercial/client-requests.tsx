import Link from "next/link";
import { clientRequests, type ClientRequestPage } from "@/lib/commercial/client-requests";
import { proposalStates } from "@/lib/commercial/types";
import { date } from "@/lib/marketplace/data";
import { CommercialPager } from "./navigation";
import s from "./commercial.module.css";

export function ClientRequestList({ data, compact = false }: { data: ClientRequestPage; compact?: boolean }) {
  if (data.error) return <p role="status">{data.error}</p>;
  return <>{(compact ? data.rows.slice(0, 3) : data.rows).map(request => <article key={request.id} className={s.quoteItem}><div><h3>{request.service}</h3><p>{request.company} · {date(request.created_at)}</p><p className={s.muted}>{request.status === "proposal" ? `Proposta: ${request.proposal_state === "draft" ? "Em revisão" : proposalStates[request.proposal_state || ""] || "Disponível"}` : request.status === "read" ? "Solicitação lida pelo profissional" : "Solicitação enviada · Aguardando resposta"}</p><div className={s.actions}>{request.conversation_id && <Link href={`/cliente/conversas/${request.conversation_id}`}>Conversar</Link>}{request.proposal_id && <Link href={`/cliente/propostas/${request.proposal_id}`}>Ver proposta</Link>}{request.contract_id && <Link href={`/cliente/gastos/${request.contract_id}`}>Ver contrato</Link>}</div></div></article>)}{!data.rows.length && <p className={s.empty}>Você ainda não enviou solicitações de orçamento. Escolha um profissional para começar.</p>}</>;
}
export async function ClientRequestsPanel({ page = 1, compact = false, sent }: { page?: number; compact?: boolean; sent?: string }) {
  const data = await clientRequests(page);
  return <section className={s.panel} aria-labelledby="client-requests-title"><h2 id="client-requests-title">Solicitações enviadas</h2>{sent && data.rows.some(row => row.id === sent) && <p role="status" className="form-success">Solicitação enviada. Acompanhe a resposta por aqui ou continue a conversa.</p>}<ClientRequestList data={data} compact={compact}/><div className={s.actions}><Link href="/cliente/propostas">Propostas recebidas</Link><Link href="/cliente/conversas">Suas conversas</Link>{compact && <Link href="/cliente/solicitacoes">Ver todas as solicitações</Link>}</div>{!compact && !data.error && <CommercialPager total={data.total} page={page} path="/cliente/solicitacoes" size={12} search={{}}/>}</section>;
}
