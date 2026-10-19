import {MessageInboxLive} from "@/components/marketplace/message-inbox-live";
import {SessionBoundary} from "@/components/session-boundary";
import type { ReactNode } from "react";
import { adminIdentity, adminMetrics } from "@/lib/admin-data";
import { AdminShell } from "@/components/admin/admin-shell";
export default async function AdminLayout({ children }: {
    children: ReactNode;
}) {
    const { supabase, user } = await adminIdentity();
    const [metrics, profile] = await Promise.all([adminMetrics(), supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle()]);
    const name = profile.data?.full_name || user.user_metadata.full_name || "Administrador";
    return <SessionBoundary key={user.id} userId={user.id}><MessageInboxLive userId={user.id}><AdminShell name={String(name)} metrics={metrics}>{children}</AdminShell></MessageInboxLive></SessionBoundary>;
}
