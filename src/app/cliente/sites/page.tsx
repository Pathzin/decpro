import Link from "next/link";
import { clientIdentity, rpc, page, type Search } from "@/lib/marketplace/data";
import { PortalHeading, PortalPager } from "@/components/marketplace/providers";
import s from "@/components/marketplace/portal.module.css";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const { supabase } = await clientIdentity();
  const data = await rpc<{ total: number; rows: { id: string; name: string }[] }>(supabase, "decpro_planning_events_page", { p_page: page(search) });
  return <>
    <PortalHeading title="Site do evento" description="Escolha um evento vinculado para editar, publicar e acompanhar seus convites."/>
    <div className={s.grid}>{data.rows.map(event => <article key={event.id} className={s.card}>
      <h2>{event.name}</h2><Link className={s.button} href={`/cliente/sites/${event.id}`}>Configurar site e RSVP →</Link>
    </article>)}</div>
    {!data.rows.length && <p className={s.empty}>Seus eventos vinculados aparecerão aqui.</p>}
    <PortalPager total={data.total} search={search} path="/cliente/sites"/>
  </>;
}
