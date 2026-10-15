import type { Search } from "@/lib/marketplace/data";
import { ProviderProfile } from "@/components/marketplace/provider-profile";
export default async function ProfilePage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){return <ProviderProfile id={(await params).id} search={await searchParams}/>;}
