import { TrustConsole } from "@/components/admin/trust-console";
import type { AdminParams } from "@/lib/admin-data";
export default async function Page({ searchParams }: { searchParams: Promise<AdminParams> }) { return <TrustConsole kind="verification" params={await searchParams}/>; }
