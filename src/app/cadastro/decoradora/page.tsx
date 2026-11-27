import { AccountChoice } from "@/components/account-choice";
import { personPattern } from "@/lib/registration-fields";
import { Brand } from "@/components/brand";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { OrganizationFields } from "@/components/organization-fields";
import { Icon } from "@/components/icon";
import { signup } from "@/app/auth/actions";
import styles from "../signup.module.css";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { ProfessionalCategoryField } from "@/components/professional-category-field";

export default async function SignupPage() {
  const categories = await loadLandingCatalog();
  return <main className={`${styles.signupPage} mono-public`}>
    <aside className={styles.photoPanel}><Link className={styles.brand} href="/" aria-label="DecPro — início"><Brand mono /></Link><div className={styles.story}><p className="eyebrow">GESTÃO COM DELICADEZA</p><h2>Mais liberdade<br />para criar.<br />Mais tranquilidade<br />para realizar.</h2><p>Seu próximo capítulo começa aqui. Um espaço pensado para cuidar da sua empresa e de cada detalhe dos seus eventos.</p></div><p className={styles.photoCaption}><Icon name="events" />Histórias extraordinárias começam com você.</p></aside>
    <section className={styles.formPanel} aria-labelledby="signup-title"><div className={styles.loginPrompt}>Já tem uma conta? <Link href="/entrar">Entrar</Link></div><div className={styles.formContent}><Link className={styles.formBrand} href="/"><Brand mono /></Link><header><h1 id="signup-title">Histórias começam aqui.</h1><p>Crie sua conta e apresente sua empresa em um só lugar.</p></header>
      <AccountChoice selected="professional"/><ActionForm action={signup} submitLabel="Criar minha conta" className={`auth-form ${styles.form}`}>
        <fieldset><legend>Sua conta</legend><div className={styles.fieldGrid}><label>Nome completo<input pattern={personPattern} name="full_name" autoComplete="name" placeholder="Seu nome completo" required minLength={3} maxLength={150} /></label><label>E-mail<input name="email" type="email" autoComplete="email" placeholder="seu@email.com" required maxLength={254} /></label><label>Senha<input name="password" type="password" autoComplete="new-password" placeholder="Pelo menos 8 caracteres" required minLength={8} maxLength={1024} /></label><label>Confirmar senha<input name="confirm_password" type="password" autoComplete="new-password" placeholder="Repita sua senha" required minLength={8} maxLength={1024} /></label></div></fieldset>
        <fieldset><legend>Sua empresa</legend><div className={styles.fieldGrid}><ProfessionalCategoryField categories={categories}/><OrganizationFields /></div></fieldset>
      </ActionForm><p className={styles.accessNote}>Após o cadastro, sua empresa aguardará a liberação de acesso.</p>
    </div></section>
  </main>;
}
