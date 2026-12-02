import { PasswordInput } from "@/components/password-input";
import {SessionBoundary} from "@/components/session-boundary";
import { redirect } from "next/navigation";
import { hasAdminChallenge, hasAdminLogin, hasDatabaseChallenge, requirePlatformAdmin } from "@/lib/admin";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm } from "@/components/action-form";
import { verifyAdmin } from "@/app/daniel/olimbo@@/decpro22/actions";
import { logout } from "@/app/auth/actions";

export default async function VerificationPage() {
  const { user, sessionId, supabase } = await requirePlatformAdmin();
  if (await hasAdminChallenge(user.id, sessionId) && await hasDatabaseChallenge(supabase)) redirect("/daniel/olimbo@@/decpro22");
  if (!await hasAdminLogin(user.id, sessionId)) redirect("/daniel/olimbo@@/decpro22/entrar");
  const question = process.env.ADMIN_SECURITY_QUESTION;
  return <SessionBoundary key={user.id} userId={user.id}><AuthShell admin title="Uma segunda verificação" description="Responda à pergunta de segurança para continuar.">
    {question ? <ActionForm action={verifyAdmin} submitLabel="Verificar acesso"><label>{question}<PasswordInput name="answer" autoComplete="off" required maxLength={72} placeholder="Sua resposta" /></label></ActionForm> : <p className="form-error" role="alert">A pergunta de segurança ainda não foi configurada.</p>}
    <form action={logout} className="auth-switch"><button className="text-button">Sair da conta</button></form>
  </AuthShell></SessionBoundary>;
}
