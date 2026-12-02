import { PasswordInput } from "@/components/password-input";
import { ActionForm } from "@/components/action-form";
import { OrganizationFields } from "@/components/organization-fields";
import { ProfessionalCategoryField } from "@/components/professional-category-field";
import { signup } from "@/app/auth/actions";
import { LegalAcceptanceField } from "@/components/legal-acceptance-field";
import type { MarketplaceCategory } from "@/lib/marketplace/category-types";
import { personPattern } from "@/lib/registration-fields";
import styles from "@/app/cadastro/signup.module.css";

/** Provider registration fields, used by /para-fornecedores/cadastro (old /cadastro/decoradora links redirect there). */
export function ProviderSignupForm({ categories, submitLabel = "Criar minha conta" }: { categories: MarketplaceCategory[]; submitLabel?: string }) {
  return <ActionForm action={signup} submitLabel={submitLabel} className={`auth-form ${styles.form}`}>
    <fieldset><legend>Sua conta</legend><div className={styles.fieldGrid}><label>Nome completo<input pattern={personPattern} name="full_name" autoComplete="name" placeholder="Seu nome completo" required minLength={3} maxLength={150} /></label><label>E-mail<input name="email" type="email" autoComplete="email" placeholder="seu@email.com" required maxLength={254} /></label><label>Senha<PasswordInput name="password" autoComplete="new-password" placeholder="Pelo menos 8 caracteres" required minLength={8} maxLength={1024} /></label><label>Confirmar senha<PasswordInput name="confirm_password" autoComplete="new-password" placeholder="Repita sua senha" required minLength={8} maxLength={1024} /></label></div></fieldset>
    <fieldset><legend>Sua empresa</legend><div className={styles.fieldGrid}><ProfessionalCategoryField categories={categories}/><OrganizationFields /></div></fieldset>
    <LegalAcceptanceField/>
  </ActionForm>;
}
