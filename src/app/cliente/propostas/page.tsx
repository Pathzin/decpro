import { page,type Search } from "@/lib/marketplace/data";
import { proposalPage } from "@/lib/commercial/data";
import { ProposalList } from "@/components/commercial/proposal-list";
import { CommercialPager } from "@/components/commercial/navigation";
import { PortalHeading } from "@/components/marketplace/providers";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const search=await searchParams,data=await proposalPage(search,true);return <><PortalHeading title="Suas propostas" description="Veja os detalhes e converse sobre o que imagina para seu evento."/><ProposalList rows={data.rows} client/><CommercialPager total={data.total} page={page(search)} path="/cliente/propostas" search={search}/></>;}
