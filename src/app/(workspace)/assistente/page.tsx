import {WorkspaceDocument} from "@/components/workspace/frame";
import { categoryOptions } from "@/lib/marketplace/categories";
import Link from "next/link";
import s from "@/components/assist/assist.module.css";
import { requireIdentity } from "@/lib/auth";
import { aiProvider } from "@/lib/assist/provider";
import { AssistPanel } from "@/components/assist/panel";

export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase } = await requireIdentity();
  const { data: identity, error } = await supabase.rpc("decpro_assist_identity");
  if (error || !identity) return <WorkspaceDocument className={s.page}><h1>DecPro Assist</h1><p>Não foi possível validar o acesso. Confira sua conta e a configuração do Assist.</p><Link href="/">Voltar ao DecPro</Link></WorkspaceDocument>;
  const client = identity.account_type === "client";
  const page = Math.max(1, Math.min(100000, Number((await searchParams).page) || 1));
  const [{ data: events }, { data: categories }] = await Promise.all([
    supabase.rpc("decpro_planning_events_page", { p_page: Math.floor(page) }),
    categoryOptions(supabase).then(data=>({data,error:null})),
  ]);
  const back = client ? "/cliente" : identity.account_type === "provider" ? "/profissional" : "/dashboard";
  return <WorkspaceDocument className={s.page}><Link href={back}>← Voltar ao meu espaço</Link><h1>DecPro Assist</h1><AssistPanel configured={aiProvider().configured} client={client} independent={!client && !identity.organization_id} events={events?.rows || []} categories={categories || []} /><nav aria-label="Eventos do Assist">{page > 1 && <Link href={`?page=${page - 1}`}>Eventos anteriores</Link>}{events?.total > page * 12 && <Link href={`?page=${page + 1}`}>Mais eventos</Link>}</nav></WorkspaceDocument>;
}
