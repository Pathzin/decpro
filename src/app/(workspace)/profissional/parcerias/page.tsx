import {Partnerships} from "@/components/marketplace/partnerships";
import type {Search} from "@/lib/marketplace/data";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){return <Partnerships search={await searchParams}/>;}
