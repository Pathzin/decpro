import { ManualRegistrations } from '@/components/admin/manual-registrations';
import Link from "next/link";
import { companies, value, type AdminParams } from "@/lib/admin-data";
import { AdminHeading, CompaniesCard } from "@/components/admin/admin-collection";
import s from "@/components/admin/admin.module.css";
const queues = [["manual", "Aguardando liberação manual"], ["awaiting_plan", "Aguardando escolha de plano"], ["awaiting_payment", "Aguardando pagamento"], ["ready", "Pagamento confirmado · liberar acesso"], ["blocked", "Contas bloqueadas"]];
export default async function ReleasePage({ searchParams }: {
    searchParams: Promise<AdminParams>;
}) { const raw = await searchParams; const queue = queues.some(([q]) => q === value(raw, "queue")) ? value(raw, "queue") : "ready"; const params = { ...raw, queue }; const data = queue === "manual" ? null : await companies(params, { p_queue: queue }); return <><AdminHeading title="Liberações" description="Pagamento e acesso são decisões independentes."/><nav className={s.tabs} aria-label="Filas de liberação">{queues.map(([q, label]) => <Link key={q} href={`/daniel/olimbo@@/decpro22/liberacoes?queue=${q}`} aria-current={queue === q ? "page" : undefined}>{label}</Link>)}</nav>{data ? <CompaniesCard {...data} params={params} path="/daniel/olimbo@@/decpro22/liberacoes"/> : <ManualRegistrations params={params}/>}</>; }
