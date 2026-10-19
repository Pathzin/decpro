import {MessageInboxLive} from "@/components/marketplace/message-inbox-live";
import {SessionBoundary} from "@/components/session-boundary";
import type { ReactNode } from "react";
import { clientIdentity } from "@/lib/marketplace/data";
import { PortalShell } from "@/components/marketplace/portal-shell";
export default async function ClientLayout({children}:{children:ReactNode}){const {profile,user}=await clientIdentity();return <SessionBoundary key={user.id} userId={user.id}><MessageInboxLive userId={user.id}><PortalShell name={profile.full_name} city={profile.city} state={profile.state}>{children}</PortalShell></MessageInboxLive></SessionBoundary>;}
