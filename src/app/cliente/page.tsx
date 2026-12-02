import {Suspense} from "react";
import {RouteSkeleton} from "@/components/ui/route-skeleton";
import { PlanningDashboardPanel } from "@/components/planning/panels";
import { ClientDashboard,ClientPayments } from "@/components/marketplace/client-dashboard";
import { ConversationList } from "@/components/marketplace/conversations";
import { ClientRequestsPanel } from "@/components/commercial/client-requests";
import { clientIdentity, rpc, type Summary } from "@/lib/marketplace/data";

export default async function ClientHome() {
  const { supabase, profile } = await clientIdentity();
  const [summary,personal]=await Promise.all([rpc<Summary>(supabase,"decpro_client_summary"),
    // The personal-event migration may not be applied everywhere yet.
    rpc<string|null>(supabase,"decpro_client_personal_event").catch(()=>undefined)]);
  return <ClientDashboard profile={profile} summary={summary} personalEvent={personal} paymentsPanel={<Suspense fallback={<RouteSkeleton kind="list" label="Carregando vencimentos…"/>}><Payments/></Suspense>}
    commercial={<Suspense fallback={<RouteSkeleton kind="list" label="Carregando solicitações…"/>}><ClientRequestsPanel compact/></Suspense>}
    planning={<Suspense fallback={<RouteSkeleton kind="planning"/>}><PlanningDashboardPanel supabase={supabase} client/></Suspense>}
    conversations={<Suspense fallback={<RouteSkeleton kind="conversation"/>}><ConversationList supabase={supabase} search={{}} path="/cliente/conversas" compact/></Suspense>}/>;
}

async function Payments(){const {supabase}=await clientIdentity();return <ClientPayments payments={await rpc<{id:string;description:string;next_due:string}[]>(supabase,"decpro_upcoming_client_payments")}/>;}
