import {ProfileHeading} from "@/components/marketplace/profile-heading";
import {Suspense} from "react";
import {RouteSkeleton} from "@/components/ui/route-skeleton";
import type {Workspace} from "@/lib/workspace/queries";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { WorkspaceShell } from "@/components/workspace/shell";
import { ProviderEditor } from "@/components/marketplace/provider-editor";
import type { Provider,Search } from "@/lib/marketplace/data";
async function ProfileData({w,searchParams}:{w:Workspace;searchParams:Promise<Search>}){const {data,error}=await w.supabase.from("provider_profiles").select("id,organization_id,professional_name,company_name,category_id,description,city,state,starting_price,availability,avatar_path,cover_path,experience_years,opening_hours,event_types,active,public_discovery,public_slug").eq("organization_id",w.organization.id).maybeSingle();if(error)throw new Error("Não foi possível consultar seu perfil público.");const {data:contact,error:ce}=data?await w.supabase.rpc("decpro_provider_contact",{p_id:data.id}):{data:{},error:null};if(ce)throw Error("Contato indisponível.");return <ProviderEditor supabase={w.supabase} provider={data?{...data,...contact} as Provider:null} search={await searchParams} heading={false}/>;}

export default async function PublicProfile({searchParams}:{searchParams:Promise<Search>}){const w=await requireActiveWorkspace();return <WorkspaceShell workspace={w} title="Perfil público" description="Sua apresentação no marketplace, sob seu controle." hideHeader><div data-profile-heading><ProfileHeading/></div><Suspense fallback={<RouteSkeleton kind="form"/>}><ProfileData w={w} searchParams={searchParams}/></Suspense></WorkspaceShell>;}
