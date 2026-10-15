import "server-only";
import { requireIdentity } from "@/lib/auth";
import { assistTools, type AssistContext, type AssistTool } from "./types";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getAssistContext(tool: AssistTool, event: string, category: string): Promise<AssistContext> {
  if (!Object.hasOwn(assistTools, tool) || (event && !uuid.test(event)) || category.length > 100) throw new Error("ASSIST_INVALID_SCOPE");
  // Re-resolve auth for every tool. The database resolves account/organization
  // and verifies the event relationship again; caller IDs never become authority.
  const { supabase } = await requireIdentity();
  const { data, error } = await supabase.rpc(`decpro_assist_${tool}`, { p_event: event || null, p_category: category }).abortSignal(AbortSignal.timeout(8000));
  if (error || !data) throw new Error("ASSIST_CONTEXT_DENIED");
  return data as AssistContext;
}
