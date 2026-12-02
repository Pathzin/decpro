import { PasswordInput } from "@/components/password-input";
import { requireAdmin } from "@/lib/admin";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { verifySensitiveAdmin } from "@/app/daniel/olimbo@@/decpro22/sensitive-actions";
import { sensitiveDestination } from "@/lib/admin-sensitive-destination";
import s from "@/components/admin/admin.module.css";
export default async function SensitiveVerification({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { supabase } = await requireAdmin();
  const destination = sensitiveDestination((await searchParams).next);
  const { data, error } = await supabase.rpc("decpro_has_sensitive_challenge");
  if (!error && data === true) redirect(destination);
  return <section className={s.card}><h1>Acesso protegido</h1><p>Esta área contém informações sensíveis. Confirme a senha de acesso para continuar. A liberação dura cinco minutos, exige a verificação administrativa válida e fica vinculada a esta sessão.</p><ActionForm className={s.form} action={verifySensitiveAdmin} submitLabel="Verificar acesso"><input type="hidden" name="next" value={destination}/><label>Senha de acesso<PasswordInput name="answer" autoComplete="off" required maxLength={72}/></label></ActionForm></section>;
}
