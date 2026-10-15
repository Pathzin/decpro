"use server";
import { requireAdmin } from "@/lib/admin";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
export async function saveCategory(_s:FormState,f:FormData):Promise<FormState>{
 const {supabase}=await requireAdmin();
 const id=String(f.get("id")||""),name=String(f.get("name")||"").trim(),slug=String(f.get("slug")||"").trim();
 if(!/^[a-z_]{2,40}$/.test(id)||name.length<2||name.length>100||!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||slug.length>100)return {error:"Informe identificador, nome e slug válidos."};
 const p_data={name,slug,icon:String(f.get("icon")||"events"),sort_order:Number(f.get("sort_order")||1000),description:String(f.get("description")||""),active:f.get("active")==="on",is_featured:f.get("is_featured")==="on",aliases:String(f.get("aliases")||"").split("\n").map(value=>value.trim()).filter(Boolean)};
 const {error}=await supabase.rpc("decpro_admin_category_settings",{p_id:id,p_data});
 if(error)return {error:"Não foi possível salvar. Confira os campos e se o slug já está em uso."};
 revalidatePath("/","layout");return {success:"Categoria salva."};
}
