import { ClientExpenses } from "@/components/marketplace/contracts";
import { PortalHeading } from "@/components/marketplace/providers";
import type { Search } from "@/lib/marketplace/data";
export default async function ExpensePage({searchParams}:{searchParams:Promise<Search>}){return <><PortalHeading title="Seu orçamento, com clareza" description="Contratos e pagamentos do seu evento, em um só lugar."/><ClientExpenses search={await searchParams}/></>;}
