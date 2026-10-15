import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
export default async function AdminPage() { await requireAdmin(); redirect("/sitedoamor/empresas"); }
