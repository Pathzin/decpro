import {ProposalContractLink} from "./proposal-contract-link";
import Link from "next/link";
import type { ProposalRow } from "@/lib/commercial/types";
import { proposalStates } from "@/lib/commercial/types";
import { money,day } from "@/lib/workspace/catalog";
import s from "./commercial.module.css";
export function ProposalList({rows,client=false}:{rows:ProposalRow[];client?:boolean}){return <section className={s.panel}>{rows.length?rows.map(proposal=><article key={proposal.id} className={s.quoteItem}><div><Link href={`${client?"/cliente":"/comercial"}/propostas/${proposal.id}`}>{proposal.title}</Link><p className={s.muted}>{client?proposal.company:proposal.client_name} · {client && proposal.proposal_state === "draft" ? "Em revisão" : proposalStates[proposal.proposal_state]} · Validade: {day(proposal.expires_on)}</p>{proposal.proposal_state==="accepted"&&(client?<ProposalContractLink id={proposal.contract_id}/>:<p className={s.badge}>Proposta aceita · Contrato pendente</p>)}</div><strong>{money(proposal.total)}</strong></article>):<p className={s.empty}>Nenhuma proposta encontrada.</p>}</section>;}
