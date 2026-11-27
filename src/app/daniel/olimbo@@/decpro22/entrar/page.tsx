import { AuthShell, AuthLink } from "@/components/auth-shell";
import { CredentialsForm } from "@/components/credentials-form";
import { adminLogin } from "@/app/daniel/olimbo@@/decpro22/actions";

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  // Visiting login never authenticates, redirects or signs out a shared session.
  return <AuthShell admin title="Acesso administrativo" description="Entre com sua conta de administrador da plataforma.">
    {params.error === "forbidden" && <p className="form-error" role="alert">Esta conta não tem acesso administrativo.</p>}
    <CredentialsForm action={adminLogin} /><p className="auth-switch"><AuthLink href="/entrar">Voltar ao DecPro</AuthLink></p>
  </AuthShell>;
}
