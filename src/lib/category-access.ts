import "server-only";
import {cache} from "react";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {CategoryCapabilities} from "./category-capabilities";
import {getCategoryCapabilities} from "./category-capabilities";
export async function readCategoryCapabilities(supabase:SupabaseClient,category:string):Promise<CategoryCapabilities>{const {data,error}=await supabase.from("provider_category_capabilities").select("capabilities,fields").eq("category_id",category).maybeSingle();if(error)throw Error("Não foi possível carregar os campos da categoria.");return data?{category,capabilities:data.capabilities,fields:data.fields}:getCategoryCapabilities(null);}
export const resolveCategoryCapabilities=cache(async(supabase:SupabaseClient,organization:string|null):Promise<CategoryCapabilities>=>{
 const {data,error}=await supabase.rpc("decpro_category_context",{p_organization:organization});
 if(error)throw new Error("Não foi possível consultar as ferramentas da sua categoria. Confira a atualização do banco.");
 return data as CategoryCapabilities;
});
