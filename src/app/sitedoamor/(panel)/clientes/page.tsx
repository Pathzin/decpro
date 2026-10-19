import { SensitiveRecords } from "@/components/admin/sensitive-records";
import type { AdminParams } from "@/lib/admin-data";
export default async function ClientsPage({ searchParams }: {
    searchParams: Promise<AdminParams>;
}) { return <SensitiveRecords params={await searchParams}/>; }
