import "server-only";
import { requireIdentity } from "@/lib/auth";
import { type AssistContext, type AssistTool } from "./types";
import { validAssistScope } from "./input";

export async function getAssistContext(tool: AssistTool, event: string, category: string): Promise<AssistContext> {
  if (!validAssistScope(tool, event, category)) throw new Error("ASSIST_INVALID_SCOPE");
  // Re-resolve auth for every tool. The database resolves account/organization
  // and verifies the event relationship again; caller IDs never become authority.
  const { supabase } = await requireIdentity();
  const { data, error } = await supabase.rpc(`decpro_assist_${tool}`, { p_event: event || null, p_category: category }).abortSignal(AbortSignal.timeout(8000));
  if (error || !data) throw new Error("ASSIST_CONTEXT_DENIED");
  return data as AssistContext;
}
