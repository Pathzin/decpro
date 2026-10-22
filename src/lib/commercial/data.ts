import "server-only";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { clientIdentity,rpc,page,text,type Search } from "@/lib/marketplace/data";
import { uuid } from "@/lib/workspace/validation";
import { notFound } from "next/navigation";
import type { IntakeOption } from "@/lib/events/intake";
import type { Lead,LeadDetail,Member,Metrics,ProposalDetail,ProposalRow } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

async function clientContractLinks(supabase:SupabaseClient,user:string,ids:string[]){
 if(!ids.length)return new Map<string,string>();
 const {data,error}=await supabase.from("client_contracts").select("id,quote_id").eq("client_id",user).in("quote_id",ids);
 if(error)throw Error("Não foi possível consultar os contratos das propostas.");
 return new Map<string,string>((data||[]).map(row=>[row.quote_id,row.id]));
}
export async function commercialOptions(){const workspace=await requireActiveWorkspace();const [options,members]=await Promise.all([workspace.supabase.from("event_intake_options").select("kind,id,label").order("position"),rpc<Member[]>(workspace.supabase,"decpro_commercial_members",{p_organization:workspace.organization.id})]);if(options.error)throw new Error("Não foi possível consultar as opções comerciais.");return {workspace,options:options.data as IntakeOption[],members};}
export async function leadPage(search:Search){const workspace=await requireActiveWorkspace();const filters=Object.fromEntries(["q","stage","source","assigned_to","event_id","from","until","status"].map(key=>[key,text(search,key)]));const result=await rpc<{rows:Lead[];total:number}>(workspace.supabase,"decpro_commercial_leads_page",{p_organization:workspace.organization.id,p_filters:filters,p_page:page(search)});return {workspace,...result};}
export async function leadDetail(id:string,search:Search={}){if(!uuid(id))notFound();const workspace=await requireActiveWorkspace();const data=await rpc<LeadDetail>(workspace.supabase,"decpro_commercial_lead_detail",{p_organization:workspace.organization.id,p_lead:id,p_page:page(search)});return {workspace,data};}
export async function commercialMetrics(){const workspace=await requireActiveWorkspace();return {workspace,metrics:await rpc<Metrics>(workspace.supabase,"decpro_commercial_metrics",{p_organization:workspace.organization.id})};}
export async function proposalPage(search:Search,client=false){const workspace=client?await clientIdentity():await requireActiveWorkspace();const result=await rpc<{rows:ProposalRow[];total:number}>(workspace.supabase,"decpro_proposals_page",{p_organization:"organization" in workspace?workspace.organization.id:null,p_state:text(search,"state"),p_page:page(search),p_search:text(search,"q")});
 if(client){const contracts=await clientContractLinks(workspace.supabase,workspace.user.id,result.rows.filter(row=>row.proposal_state==="accepted").map(row=>row.id));result.rows=result.rows.map(row=>({...row,contract_id:contracts.get(row.id)}));}
 return {workspace,...result};}
export async function proposalDetail(id:string,version:string|undefined,client=false){if(!uuid(id))notFound();const workspace=client?await clientIdentity():await requireActiveWorkspace();const num=version?Number(version):null;if(num!==null&&(!Number.isSafeInteger(num)||num<1))notFound();if("organization" in workspace){const {data,error}=await workspace.supabase.from("quotes").select("id").eq("organization_id",workspace.organization.id).eq("id",id).eq("is_commercial",true).maybeSingle();if(error)throw new Error("Proposta indisponível.");if(!data)notFound();}
 const detail=await rpc<ProposalDetail>(workspace.supabase,"decpro_proposal_detail",{p_quote:id,p_version:num});
 const contracts=client&&detail.state==="accepted"?await clientContractLinks(workspace.supabase,workspace.user.id,[id]):new Map<string,string>();
 return {workspace,detail,contractId:contracts.get(id)};}
