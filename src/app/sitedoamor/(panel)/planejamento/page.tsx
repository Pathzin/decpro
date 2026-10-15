import {requireAdmin} from "@/lib/admin";
import type {Search} from "@/lib/marketplace/data";
import {Rules,TemplateLibrary} from "@/components/planning/panels";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const w=await requireAdmin();return <section className="detail-section"><h1>Templates e regras de planejamento</h1><Rules supabase={w.supabase} global/><TemplateLibrary supabase={w.supabase} global search={await searchParams}/></section>;}
