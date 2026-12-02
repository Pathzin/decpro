import { ClientExpenses } from "@/components/marketplace/contracts";
import { PortalHeading } from "@/components/marketplace/providers";
import type { Search } from "@/lib/marketplace/data";
export default async function ExpensePage({searchParams}:{searchParams:Promise<Search>}){return <><PortalHeading title="Seu orçamento, com clareza" description="Propostas aceitas, gastos e pagamentos do seu evento."/><ClientExpenses search={await searchParams}/></>;}
