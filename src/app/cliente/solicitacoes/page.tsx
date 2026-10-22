import { ClientRequestsPanel } from "@/components/commercial/client-requests";
import { PortalHeading } from "@/components/marketplace/providers";
import { page, text, type Search } from "@/lib/marketplace/data";
export const metadata = { title: "Solicitações enviadas | DecPro", robots: { index: false, follow: false } };
export default async function RequestsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  return <><PortalHeading title="Seus pedidos de orçamento" description="Da solicitação à proposta, acompanhe cada atendimento."/><ClientRequestsPanel page={page(search)} sent={text(search, "sent")}/></>;
}
