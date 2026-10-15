"use server";
import { requireIdentity, getWorkspace, workspacePath } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/action-form";
export async function setInvitedPassword(_state: FormState, data: FormData): Promise<FormState> { const { supabase } = await requireIdentity(); const password = String(data.get("password") || ""); if (password.length < 8 || password.length > 1024 || password !== data.get("confirm_password"))
    return { error: "Informe senhas iguais, com pelo menos oito caracteres." }; const { error } = await supabase.auth.updateUser({ password }); if (error)
    return { error: "Não foi possível definir a senha. Solicite um novo convite se a sessão expirou." }; const workspace = await getWorkspace(); redirect(workspacePath(workspace.organization)); }
