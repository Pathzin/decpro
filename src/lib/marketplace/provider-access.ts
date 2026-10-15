import "server-only";
import {cache} from "react";
import { redirect } from "next/navigation";
import { requireIdentity } from "@/lib/auth";
import { accountType } from "./account";
import { requireActiveWorkspace } from "@/lib/workspace/access";
export const providerIdentity = cache(async function providerIdentity(){const identity=await requireIdentity();const type=await accountType(identity.supabase,identity.user.id);if(type==="client")redirect("/cliente");if(type==="provider"){const {data:profile,error}=await identity.supabase.from("profiles").select("full_name").eq("id",identity.user.id).maybeSingle();if(error)throw Error("Perfil indisponível.");return {...identity,organization:null,fullName:String(profile?.full_name||identity.user.user_metadata.full_name||"Complete seu nome")};}return requireActiveWorkspace();});
