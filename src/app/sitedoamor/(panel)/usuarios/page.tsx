import { AdminPeople } from "@/components/admin/admin-people";
import type { AdminParams } from "@/lib/admin-data";
export default async function UsersPage({ searchParams }: {
    searchParams: Promise<AdminParams>;
}) { return <AdminPeople kind="users" params={await searchParams}/>; }
