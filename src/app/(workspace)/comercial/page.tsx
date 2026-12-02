import Link from "next/link";
import { commercialMetrics } from "@/lib/commercial/data";
import { WorkspaceShell } from "@/components/workspace/shell";
import { CommercialNav } from "@/components/commercial/navigation";
import { money } from "@/lib/workspace/catalog";
import s from "@/components/commercial/commercial.module.css";
export default async function Page(){const {workspace,metrics:m}=await commercialMetrics();
 // Four indicators that answer "how is my sales going"; details appear only once there is data.
 const cards:[string,string|number][]=[["Novos leads",m.new],["Propostas abertas",m.open_proposals],["Valor em negociação",money(m.negotiating)],["Taxa de conversão",`${m.conversion}%`]];
 const results:[string,string|number][]=[["Negócios ganhos",m.won],["Valor ganho",money(m.won_value)],["Ticket médio",money(m.average_ticket)],["Negócios perdidos",m.lost]];
 return <WorkspaceShell workspace={workspace} title="Comercial" description="Como estão suas vendas: contatos novos, propostas abertas e valor em negociação."><CommercialNav active=""/>
  <div className={s.toolbar}><span>{m.followups===1?"1 follow-up para hoje":m.followups?`${m.followups} follow-ups para hoje`:"Nenhum follow-up para hoje"}</span><Link href="/comercial/leads/novo" className="primary-button">Novo lead</Link></div>
  <section className={s.metrics}>{cards.map(([label,value])=><article className={s.metric} key={label}><span>{label}</span><strong>{value}</strong></article>)}</section>
  {m.total===0?<section className={s.panel}><h2>Nenhum lead ainda</h2><p className={s.muted}>Cadastre seu primeiro atendimento. Leads recebidos pelo Romam também aparecem aqui.</p></section>:<>
  <section className={s.panel}><h2>Resultados</h2><dl className="financial-summary">{results.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><p className={s.muted}>Conversão: negócios ganhos divididos pelo total de leads.</p></section>
  <section className={s.summaryList}>{[["Leads por origem",m.by_source],["Leads por estágio",m.by_stage]].map(([label,rows])=><div className={s.panel} key={String(label)}><h2>{String(label)}</h2><dl>{(rows as {label:string;count:number}[]).map(row=><div key={row.label}><dt>{row.label}</dt><dd>{row.count}</dd></div>)}</dl></div>)}</section></>}
 </WorkspaceShell>;}
