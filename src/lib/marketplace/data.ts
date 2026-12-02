import {signedImages} from "@/lib/workspace/signed-images";
import "server-only";
import { discoveryFilters } from "./discovery-filters";
import { providerPreview } from "./provider-preview";
import { cache } from "react";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/auth";
import type { Trust } from "./trust-types";
import { accountType } from "./account";
import type { SupabaseClient } from "@supabase/supabase-js";
import { thumbnailPath } from "@/lib/workspace/images";
export type Search=Record<string,string|string[]|undefined>;
export type ClientProfile={user_id:string;full_name:string;phone:string;city:string;state:string;budget:number|null;event_date:string|null;event_type:string|null;guests:number|null};
export type Provider={is_demo?:boolean;demo_image?:string;partner?:boolean;recommendation_reasons?:string[];public_phone?:boolean;public_whatsapp?:boolean;trust?:Trust;date_availability?:string;search_date?:string|null;id:string;organization_id?:string|null;professional_name:string;company_name:string;category_id:string;category_name?:string;description:string;city:string;state:string;starting_price:number|null;availability:string|null;avatar_path:string|null;cover_path:string|null;experience_years?:number|null;phone?:string|null;whatsapp?:string|null;opening_hours?:string|null;active?:boolean;public_discovery?:boolean;public_slug?:string;event_types?:string[]};
export type Summary={budget:number|null;contracted:number;paid:number;due:number;remaining:number|null};
export type Conversation={id:string;client_id:string;provider_id:string;updated_at:string;company_name:string;full_name:string;last_message:string|null;unread:number};
export type Contract={id:string;provider_id:string;registered_by?:string;disputed_by?:string|null;title?:string|null;description:string;total:number;deposit_amount:number;final_due_date:string;status:string;company_name:string;full_name:string;paid:number;reported:number;next_due:string|null};
export const clientIdentity=cache(async()=>{const identity=await requireIdentity();if(await accountType(identity.supabase,identity.user.id)!=="client")redirect("/dashboard");const {data,error}=await identity.supabase.from("client_profiles").select("user_id,full_name,phone,city,state,budget,event_date,event_type,guests").eq("user_id",identity.user.id).single();if(error||!data)redirect("/cadastro/cliente?completar=1");return {...identity,profile:data as ClientProfile};});
export const text=(s:Search,key:string)=>typeof s[key]==="string"?(s[key] as string).slice(0,100):"";
export const page=(s:Search)=>Math.min(100000,Math.max(1,Math.floor(Number(text(s,"page")))||1));
export const money=(n:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(n);
export const date=(n:string|null)=>n?new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo"}).format(new Date(n.length===10?`${n}T12:00:00Z`:n)):"—";
export async function rpc<T>(supabase:SupabaseClient,name:string,args:Record<string,unknown>={}){const {data,error}=await supabase.rpc(name,args);if(error?.code==="23505"&&error.message.includes("Já existe uma empresa"))throw new Error(error.message);if(error?.code==="23514"&&error.message.startsWith("Para publicar seu perfil, complete: "))throw new Error(error.message.slice(0,1000));if(error?.message.includes("capacity exceeded"))throw new Error("O profissional não tem capacidade nesta data. Combine outra data antes de confirmar.");if(error)throw new Error("Não foi possível concluir esta operação. Confira os dados e a configuração do portal.");return data as T;}
export async function discover(s:Search,category="",favorites=false,preview=false){const w=await clientIdentity();const filters=discoveryFilters(s,w.profile,favorites);const num=(k:string)=>text(s,k)!==""&&Number.isFinite(Number(text(s,k)))?Number(text(s,k)):null;const data=await rpc<{total:number;rows:Provider[]}>(w.supabase,preview?"decpro_discover_catalog_preview":"decpro_discover_catalog_providers",{p_category:category,p_city:filters.city,p_state:filters.state,p_search:text(s,"q"),p_budget:filters.budget,p_min:num("min"),p_max:num("max"),p_event_type:text(s,"event_type"),p_date:/^\d{4}-\d{2}-\d{2}$/.test(text(s,"event_date"))?text(s,"event_date"):null,p_only_available:filters.onlyAvailable,p_sort:text(s,"sort")||"recommended",p_page:page(s),p_favorites:favorites,p_rating:num("rating"),p_verified:text(s,"verified")==="on"});return {...data,workspace:w};}
export async function images(supabase:SupabaseClient,paths:(string|null|undefined)[],fullSize?:string|null){const selected=paths.filter((p):p is string=>!!p).map(thumbnailPath);if(fullSize)selected.push(fullSize);if(!selected.length)return new Map<string,string>();const {data,error}=await signedImages(supabase,"decpro-providers",selected,600);if(error)throw new Error("Não foi possível carregar as imagens.");return new Map((data||[]).filter(p=>p.path&&p.signedUrl).map(p=>[p.path!,p.signedUrl!]));}

// The preview RPC limits PostgreSQL to two using the same guarded ranking.
// Keep the final presentation bound as well.
export async function discoverPreview(search: Search, category = "") {
  const data = await discover({ ...search, page: "1", sort: "recommended" }, category,false,true);
  return { ...data, rows: providerPreview(data.rows) };
}
