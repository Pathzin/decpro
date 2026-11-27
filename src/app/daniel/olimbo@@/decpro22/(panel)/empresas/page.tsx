import { companies, type AdminParams } from "@/lib/admin-data";
import { AdminHeading, CompaniesCard } from "@/components/admin/admin-collection";
import { NewCompany } from "@/components/admin/new-company";
export default async function CompaniesPage({ searchParams }: {
    searchParams: Promise<AdminParams>;
}) { const params = await searchParams; const data = await companies(params); return <><AdminHeading title="Empresas" description="Gerencie empresas, pagamentos e liberações de acesso ao DecPro."><NewCompany /></AdminHeading><CompaniesCard {...data} params={params} path="/daniel/olimbo@@/decpro22/empresas"/></>; }
