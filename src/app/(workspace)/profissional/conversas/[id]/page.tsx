import { rpc } from "@/lib/marketplace/data";
import { providerIdentity } from "@/lib/marketplace/provider-access";

import { ChatWindow } from "@/components/marketplace/chat-window";
import { messagePage } from "@/app/conversation-actions";
import { ActionForm } from "@/components/action-form";
import { createContract } from "@/app/provider-actions";
import { ContractList } from "@/components/marketplace/contracts";
import type { Search } from "@/lib/marketplace/data";
import s from "@/components/marketplace/portal.module.css";
export default async function ProviderChat({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const w=await providerIdentity(),{id}=await params;const contact=await rpc<{company_name:string;full_name:string}>(w.supabase,"decpro_conversation_detail",{p_id:id});return <><ChatWindow key={id} id={id} userId={w.user.id} name={contact.full_name} initial={(await messagePage(id)).reverse()}/><details className={s.more}><summary>Enviar proposta de contrato</summary><section className={s.card}><ActionForm action={createContract} className={s.form} submitLabel="Enviar proposta"><input name="conversation_id" type="hidden" value={id}/><label>Descrição<input name="description" required minLength={2} maxLength={500}/></label><label>Valor total (R$)<input name="total" type="number" min="0.01" step="0.01" required/></label><label>Tipo de entrada<select name="deposit_type"><option value="percent">Percentual</option><option value="fixed">Valor fixo</option></select></label><label>Entrada · percentual ou valor<input name="deposit_value" type="number" min="0" step="0.01" required/></label><label>Vencimento final · data fixa<input name="final_due_date" type="date"/></label><label>Ou dias antes do evento · opcional<input name="days_before" type="number" min="0" max="365" placeholder="Ex.: 15"/></label></ActionForm></section></details><ContractList supabase={w.supabase} search={await searchParams} conversation={id} client={false} path={`/profissional/conversas/${id}`}/></>;}
