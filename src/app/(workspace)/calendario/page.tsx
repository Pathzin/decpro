import { ProviderCalendar } from "@/components/marketplace/provider-trust-settings";
import Link from "next/link";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { workspaceRpc } from "@/lib/workspace/queries";
import { day } from "@/lib/workspace/catalog";
import { validDate } from "@/lib/workspace/validation";
import { WorkspaceShell } from "@/components/workspace/shell";
import { Collection, type Search } from "@/components/workspace/collection";
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const workspace = await requireActiveWorkspace(), search = await searchParams;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const from = validDate(String(search.from || "")) ? String(search.from) : today;
  const end = new Date(from + "T12:00:00Z"); end.setUTCDate(end.getUTCDate() + 30);
  const until = validDate(String(search.until || "")) ? String(search.until) : end.toISOString().slice(0, 10);
  const page = Math.max(1,Math.min(100000,Math.floor(Number(search.agenda_page) || 1)));
  const result = await workspaceRpc<{total:number;rows:{id:string;date:string;time:string;title:string;subtitle:string;type:string;link:string}[]}>(workspace,"decpro_calendar_page",{p_from:from,p_until:until,p_page:page});
  const agenda = result.rows;
  const {data:profile,error:providerError}=await workspace.supabase.from("provider_profiles").select("id").eq("organization_id",workspace.organization.id).maybeSingle();
  if(providerError)throw new Error("N?o foi poss?vel consultar a agenda do perfil p?blico.");
  return <WorkspaceShell workspace={workspace} title="Calendário" description="Seus eventos, prazos e encontros em uma agenda tranquila."><form className="collection-filter" method="get"><label>De<input type="date" name="from" defaultValue={from} required /></label><label>Até<input type="date" name="until" defaultValue={until} required /></label><button className="outline-button">Consultar período</button></form><section className="detail-section"><h2>Agenda do período</h2>{agenda.length ? <ul className="agenda-list">{agenda.map(item => <li key={item.type + item.id}><time dateTime={item.date}>{day(item.date)}<span>{item.time.slice(0, 5)}</span></time><div><span className="eyebrow">{item.type}</span><h3>{item.link ? <Link href={item.link}>{item.title} →</Link> : item.title}</h3><p>{item.subtitle}</p></div></li>)}</ul> : <div className="operational-empty"><p>Nenhum compromisso neste período.</p><span>Adicione um encontro ou cadastre seu primeiro evento.</span></div>}{result.total > 30 && <nav className="pagination" aria-label="Paginar agenda">{[page-1,page,page+1].filter(value => value>=1 && value<=Math.ceil(result.total/30)).map(value => <Link key={value} href={`?from=${from}&until=${until}&agenda_page=${value}`} aria-current={value===page ? "page" : undefined}>{value}</Link>)}</nav>}</section>{profile&&<section className="detail-section"><ProviderCalendar supabase={workspace.supabase} id={profile.id} search={search} path="/calendario"/></section>}<Collection workspace={workspace} resource="appointments" search={search} /></WorkspaceShell>;
}
