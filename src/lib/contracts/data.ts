import {signedImages} from "@/lib/workspace/signed-images";
import "server-only";
import { notFound } from "next/navigation";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { page,rpc,text,type Search } from "@/lib/marketplace/data";
import { uuid } from "@/lib/workspace/validation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ManagedContract,Receivables } from "./types";
export async function contractPage(search:Search){const workspace=await requireActiveWorkspace();const event=text(search,"event_id");if(event&&!uuid(event))notFound();const data=await rpc<{total:number;rows:ManagedContract[]}>(workspace.supabase,"decpro_managed_contract_page",{p_organization:workspace.organization.id,p_page:page(search),p_search:text(search,"q"),p_status:text(search,"status"),p_event:event||null});return {workspace,...data};}
export async function managedContract(id:string){if(!uuid(id))notFound();const workspace=await requireActiveWorkspace();const {data,error}=await workspace.supabase.from("client_contracts").select("id").eq("id",id).eq("organization_id",workspace.organization.id).maybeSingle();if(error)throw new Error("Contrato indisponível.");if(!data)notFound();return {workspace};}
export async function receivables(supabase:SupabaseClient,organization:string){return rpc<Receivables>(supabase,"decpro_receivables_summary",{p_organization:organization});}
export async function contractImages(supabase:SupabaseClient,paths:(string|null)[]){const selected=[...new Set(paths.filter((p):p is string=>!!p))];if(!selected.length)return new Map<string,string>();const {data,error}=await signedImages(supabase,"decpro-assets",selected,300);if(error||(data||[]).some(p=>p.error))throw new Error("Não foi possível carregar os anexos protegidos.");return new Map((data||[]).filter(p=>p.path&&p.signedUrl).map(p=>[p.path!,p.signedUrl!]));}
