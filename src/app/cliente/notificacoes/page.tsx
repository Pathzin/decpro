import { clientIdentity, rpc, page, type Search } from "@/lib/marketplace/data";
import { Notifications, type Inbox } from "@/components/growth/notifications";
import { PortalPager } from "@/components/marketplace/providers";
import { currentAdminLink } from "@/lib/admin-path";
import { rebrand } from "@/lib/brand";

export default async function ClientNotifications({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams, { supabase } = await clientIdentity();
  const raw = await rpc<Inbox>(supabase, "decpro_notifications_page", { p_page: page(search) });
  const data = { ...raw, rows: raw.rows.map(row => ({ ...row, link: currentAdminLink(row.link), title: rebrand(row.title) })) };
  return <><Notifications data={data} client/><PortalPager total={data.total} search={search} path="/cliente/notificacoes" size={24}/></>;
}
