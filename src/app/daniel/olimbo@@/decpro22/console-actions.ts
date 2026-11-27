"use server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/admin";
import { organizationInput } from "@/lib/organization-input";
import { isPlanId } from "@/lib/plans";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/action-form";
export async function createAdminCompany(_state: FormState, data: FormData): Promise<FormState> {
    const { supabase, user } = await requireAdmin();
    const input = organizationInput(data), email = String(data.get("email") || "").trim(), name = String(data.get("full_name") || "").trim(), plan = String(data.get("plan") || ""), status = String(data.get("status") || "");
    if (input.error)
        return { error: input.error };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || name.length < 2 || name.length > 150 || !["pending", "active", "blocked"].includes(status) || (plan && !isPlanId(plan)) || data.get("confirm") !== "yes")
        return { error: "Confira os dados e confirme o envio do convite." };
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY, site = process.env.DECPRO_SITE_URL, url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!key || !site || !url)
        return { error: "O convite requer SUPABASE_SERVICE_ROLE_KEY e DECPRO_SITE_URL configurados somente no servidor." };
    let destination: URL;
    try {
        destination = new URL("/auth/convite", site);
        if (destination.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(destination.hostname)))
            throw new Error();
    }
    catch {
        return { error: "Configure uma URL HTTPS válida para os convites." };
    }
    const { data: available, error: availabilityError } = await supabase.rpc("decpro_admin_invite_available", { p_email: email });
    if (availabilityError)
        return { error: "Não foi possível validar o convite. Verifique a migration do painel." };
    if (available !== true)
        return { error: "Este e-mail já possui uma conta. Informe o e-mail de um novo responsável." };
    // The privileged client exists only within this guarded server action. Its session
    // never replaces the authenticated admin's SSR client or cookies.
    const authAdmin = createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data: invitation, error } = await authAdmin.auth.admin.inviteUserByEmail(email, { data: { full_name: name }, redirectTo: destination.href });
    if (error || !invitation.user)
        return { error: "Não foi possível enviar o convite. Verifique se a conta já existe e se o envio de e-mails está configurado." };
    if (invitation.user.id === user.id || invitation.user.email?.toLowerCase() !== email.toLowerCase())
        return { error: "O convite não corresponde a uma nova conta independente." };
    const { error: creation } = await supabase.rpc("decpro_admin_create_company", { p_user_id: invitation.user.id, ...input.values, p_full_name: name, p_plan: plan || null, p_status: status });
    if (creation)
        return { error: "O convite foi enviado, mas a criação da empresa falhou. A empresa não foi gravada parcialmente. Confira a migration; o responsável poderá concluir pelo onboarding." };
    revalidatePath("/daniel/olimbo@@/decpro22", "layout");
    return { success: "Empresa criada. Convite enviado para o responsável definir sua senha." };
}
