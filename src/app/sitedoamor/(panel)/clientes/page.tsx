import { AdminPeople } from "@/components/admin/admin-people";
import type { AdminParams } from "@/lib/admin-data";
export default async function ClientsPage({ searchParams }: {
    searchParams: Promise<AdminParams>;
}) { return <AdminPeople kind="clients" params={await searchParams}/>; }
