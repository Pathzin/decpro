import { PasswordInput } from "@/components/password-input";
import { ActionForm, type FormAction } from "./action-form";

export function CredentialsForm({ action, signup = false }: { action: FormAction; signup?: boolean }) {
  return <ActionForm action={action} submitLabel={signup ? "Criar minha conta" : "Entrar"}>
    {signup && <label>Nome completo<input name="full_name" autoComplete="name" placeholder="Seu nome completo" required minLength={3} maxLength={150} /></label>}
    {signup ? <label>E-mail<input name="email" type="email" autoComplete="email" placeholder="voce@empresa.com.br" required maxLength={254} /></label>
      : <label>Usuário<input name="email" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Seu usuário" required maxLength={254} /></label>}
    <label>Senha<PasswordInput name="password" autoComplete={signup ? "new-password" : "current-password"} placeholder={signup ? "Pelo menos 8 caracteres" : "Sua senha"} required minLength={signup ? 8 : 1} maxLength={1024} /></label>
  </ActionForm>;
}
