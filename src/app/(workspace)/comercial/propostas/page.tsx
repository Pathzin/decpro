import Link from "next/link";
import {QuoteRequests} from "@/components/commercial/quote-requests";
import { proposalPage } from "@/lib/commercial/data";
import { proposalStates } from "@/lib/commercial/types";
import { text,page,type Search } from "@/lib/marketplace/data";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { WorkspaceShell } from "@/components/workspace/shell";
import { CommercialNav,CommercialPager } from "@/components/commercial/navigation";
import { ProposalList } from "@/components/commercial/proposal-list";
import s from "@/components/commercial/commercial.module.css";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const search=await searchParams,[data,workspace]=await Promise.all([proposalPage(search),requireActiveWorkspace()]);return <WorkspaceShell workspace={workspace} title="Orçamentos" description="Pedidos de orçamento dos clientes e as propostas que você enviou. Quando o cliente aceitar, gere o contrato."><CommercialNav active="propostas"/><QuoteRequests page={Math.max(1,Math.floor(Number(text(search,"requests_page")))||1)}/><form className={s.filters}><label>Buscar<input name="q" defaultValue={text(search,"q")} maxLength={100} placeholder="Cliente ou título"/></label><label>Status<select name="state" defaultValue={text(search,"state")}><option value="">Todos</option>{Object.entries(proposalStates).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button className="outline-button">Filtrar</button></form><p className={s.muted}>Para criar uma proposta, abra o lead em <Link href="/comercial/leads">Comercial › Leads</Link> e use “Criar proposta”. <Link href="/orcamentos">Ver orçamentos anteriores</Link></p><ProposalList rows={data.rows}/><CommercialPager total={data.total} page={page(search)} path="/comercial/propostas" search={search}/></WorkspaceShell>;}
