import {SessionBoundary} from "@/components/session-boundary";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getIdentity, getWorkspace, workspacePath } from "@/lib/auth";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { LoginForm } from "./login-form";
import styles from "./login.module.css";
import { login } from "@/app/auth/actions";
import { landingDestination } from "@/lib/landing-destination";
import { accountType } from "@/lib/marketplace/account";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const destination = landingDestination((await searchParams).next);
  const { user, supabase } = await getIdentity();
  if (user && destination && await accountType(supabase, user.id) === "client") redirect(destination);
  const pending = user ? workspacePath((await getWorkspace()).organization) : null;
  // An unfinished decorator signup keeps its session; send it back to its step, except /onboarding.
  if (pending && pending !== "/onboarding") redirect(pending);
  const signupHref = destination ? `/cadastro/cliente?${new URLSearchParams({next:destination})}` : "/cadastro";
  return <main className={`${styles.loginPage}`}><SessionBoundary userId={null}/>
    <div className={styles.backdrop} aria-hidden="true"/>
    <section className={styles.photoPanel} aria-labelledby="story-title">
      <Link href="/" className={styles.photoBrand} aria-label="Romam — início"><Image src="/branding/logo-romam-monogram-white.png" alt="" width={434} height={287} className={styles.brandMark}/><Image src="/branding/logo-romam-wordmark-white.png" alt="Romam" width={1104} height={198} className={styles.brandWord}/></Link>
      <div className={styles.story}><h1 id="story-title">Organização para eventos extraordinários.</h1><p>Uma plataforma completa para decoradoras de casamento e eventos que desejam mais gestão, controle e liberdade para criar experiências inesquecíveis.</p></div>
      <ul className={styles.benefits}><li><Icon name="calendar" /><span>Gestão completa de eventos</span></li><li><Icon name="inventory" /><span>Controle de acervo e reservas</span></li><li><Icon name="clients" /><span>Rede de fornecedores confiáveis</span></li></ul>
    </section>
    <section className={styles.formPanel} aria-labelledby="login-title">
      <div className={styles.stage}>
        <div className={styles.card}>
          <Link href="/" className={styles.formBrand} aria-label="Romam — início"><Image src="/branding/logo-romam-monogram.png" alt="Romam" width={434} height={287} className={styles.formMark}/></Link>
          <header className={styles.welcome}><h2 id="login-title">Bem-vindo(a) de volta</h2><p>Entre com seu e-mail e senha para acessar sua conta.</p></header>
          <LoginForm action={login} destination={destination} />
          <p className={styles.signupPrompt}><span>Ainda não tem uma conta?</span> <Link href={signupHref}>Criar conta gratuita</Link></p>
        </div>
      </div>
    </section>
  </main>;
}
