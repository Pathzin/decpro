import {notFound} from "next/navigation";
import {adminIdentity} from "@/lib/admin-data";
import {uuid} from "@/lib/workspace/validation";
import {SiteSupportChat} from "@/components/event-sites/support";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{page?:string}>}){const {id}=await params;if(!uuid(id))notFound();const w=await adminIdentity(),s=await searchParams;return <SiteSupportChat supabase={w.supabase} userId={w.user.id} id={id} admin page={Math.max(1,Number(s.page)||1)}/>;}
