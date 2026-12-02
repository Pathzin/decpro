import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Icon } from "@/components/icon";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { ProviderSignupForm } from "@/components/providers/provider-signup-form";
import styles from "@/app/cadastro/signup.module.css";
import s from "./page.module.css";

export const metadata: Metadata = { title: "Cadastre seu negócio | Romam", robots: { index: false, follow: true } };

export default async function ProviderSignupPage() {
  const categories = await loadLandingCatalog();
  return <main className={`${styles.signupPage} mono-public`}>
    <aside className={styles.photoPanel}><Link className={styles.brand} href="/" aria-label="Romam — início"><Brand mono /></Link>
      <div className={`${styles.story} ${s.story}`}><span className={s.badge}>Grátis no lançamento</span><h2>Seu trabalho merece ser encontrado.</h2>
        <ol className={s.steps}><li><span>1</span>Você envia o cadastro</li><li><span>2</span>Nossa equipe analisa os dados</li><li><span>3</span>Com o acesso liberado, você monta o perfil</li></ol></div>
      <p className={styles.photoCaption}><Icon name="shield" />Todo fornecedor é analisado antes de aparecer no Romam.</p></aside>
    <section className={styles.formPanel} aria-labelledby="signup-title"><div className={styles.loginPrompt}>Já tem uma conta? <Link href="/entrar">Entrar</Link></div><div className={styles.formContent}><Link className={styles.formBrand} href="/"><Brand mono /></Link>
      <header><h1 id="signup-title">Cadastre seu negócio</h1><p>Preencha os dados abaixo. Depois do envio, sua conta aguarda a análise da nossa equipe. <Link className={s.more} href="/para-fornecedores">Saiba como funciona</Link></p></header>
      <ProviderSignupForm categories={categories} submitLabel="Enviar cadastro para análise"/>
      <p className={styles.accessNote}>Aceitamos CPF ou CNPJ. Portfólio e serviços entram depois da liberação.</p>
    </div></section>
  </main>;
}
