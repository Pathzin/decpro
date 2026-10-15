import "server-only";
import {cache} from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
export const accountRecord = cache(async function accountRecord(supabase:SupabaseClient,userId:string){const {data,error}=await supabase.from("decpro_accounts").select("account_type").eq("user_id",userId).maybeSingle();if(error)throw new Error("Não foi possível consultar o tipo da conta. Confira a migration do portal.");return data?.account_type as "client"|"provider"|"decorator"|undefined;});
export async function accountType(supabase:SupabaseClient,userId:string){const type=await accountRecord(supabase,userId);return type==="client"?"client":type==="provider"?"provider":"decorator";}
