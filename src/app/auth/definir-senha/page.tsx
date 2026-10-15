import { requireIdentity } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { setInvitedPassword } from "@/app/auth/invite-actions";
import { AuthShell } from "@/components/auth-shell";
export default async function SetPasswordPage() { await requireIdentity(); return <AuthShell title="Defina sua senha" description="Conclua seu convite ao DecPro."><ActionForm action={setInvitedPassword} submitLabel="Salvar senha"><label>Senha<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={1024} required/></label><label>Confirmar senha<input name="confirm_password" type="password" autoComplete="new-password" minLength={8} maxLength={1024} required/></label></ActionForm></AuthShell>; }
