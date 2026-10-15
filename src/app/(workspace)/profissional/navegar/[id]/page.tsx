import {ProviderProfile} from "@/components/marketplace/provider-profile";
import type {Search} from "@/lib/marketplace/data";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<Search>}){const [p,search]=await Promise.all([params,searchParams]);return <ProviderProfile id={p.id} search={search} audience="professional"/>;}
