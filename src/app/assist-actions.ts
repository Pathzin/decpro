"use server";
import { requireIdentity } from "@/lib/auth";
import { getAssistContext } from "@/lib/assist/context";
import { aiProvider, minimizeContext } from "@/lib/assist/provider";
import { assistTools, type AssistState, type AssistTool } from "@/lib/assist/types";

export async function askAssist(_state: AssistState, form: FormData): Promise<AssistState> {
  const { supabase } = await requireIdentity();
  const provider = aiProvider();
  if (!provider.configured) return { error: "DecPro Assist ainda não configurado." };
  const question = String(form.get("question") || "").trim();
  const tool = String(form.get("tool") || "") as AssistTool;
  if (!question || question.length > 1000 || !Object.hasOwn(assistTools, tool) || form.get("consent") !== "on") return { error: "Escolha um assunto, escreva sua pergunta e confirme o envio do contexto mínimo." };
  try {
    const { data, error } = await supabase.rpc("decpro_take_assist_turn").abortSignal(AbortSignal.timeout(5000));
    if (error) return { error: "Não foi possível validar o acesso ao Assist." };
    if (data !== true) return { error: "Você atingiu o limite do Assist. Tente novamente mais tarde." };
    const context = minimizeContext(await getAssistContext(tool, String(form.get("event") || ""), String(form.get("category") || "")));
    const answer = await provider.answer(question, context);
    return { answer, context };
  } catch { return { error: "Não foi possível responder agora. Confira o evento escolhido ou tente novamente mais tarde." }; }
}
