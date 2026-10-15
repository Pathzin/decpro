import { redirect } from "next/navigation";
import { getIdentity } from "@/lib/auth";
import { findPlatformAdmin, hasAdminChallenge, hasDatabaseChallenge, requirePlatformAdmin } from "@/lib/admin";
import { AuthShell, AuthLink } from "@/components/auth-shell";
import { CredentialsForm } from "@/components/credentials-form";
import { adminLogin } from "@/app/sitedoamor/actions";

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const { supabase, user } = await getIdentity({ tolerateSessionFailure: true });
  if (user) {
    const { data, error } = await findPlatformAdmin(supabase, user.id);
    if (!error && data) {
      const identity = await requirePlatformAdmin();
      redirect(await hasAdminChallenge(user.id, identity.sessionId) && await hasDatabaseChallenge(supabase) ? "/sitedoamor" : "/sitedoamor/verificacao");
    }
  }
  return <AuthShell admin title="Acesso administrativo" description="Entre com sua conta de administrador da plataforma.">
    {params.error === "forbidden" && <p className="form-error" role="alert">Esta conta não tem acesso administrativo.</p>}
    <CredentialsForm action={adminLogin} /><p className="auth-switch"><AuthLink href="/entrar">Voltar ao DecPro</AuthLink></p>
  </AuthShell>;
}
