import {SessionBoundary} from "@/components/session-boundary";
import { Brand } from "@/components/brand";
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
  if (user) redirect(workspacePath((await getWorkspace()).organization));
  return <main className={styles.loginPage}><SessionBoundary userId={null}/>
    <section className={styles.photoPanel} aria-labelledby="story-title">
      <Link href="/" className={styles.photoBrand} aria-label="DecPro — início"><Brand /></Link>
      <div className={styles.story}><h1 id="story-title">Organização<br />{" "}para eventos<br />{" "}extraordinários.</h1><p>Uma plataforma completa para decoradoras de casamento e eventos que desejam mais gestão, controle e liberdade para criar experiências inesquecíveis.</p></div>
      <ul className={styles.benefits}><li><Icon name="calendar" /><span>Gestão completa<br />de eventos</span></li><li><Icon name="inventory" /><span>Controle de acervo<br />e reservas</span></li><li><Icon name="clients" /><span>Rede de fornecedores<br />confiáveis</span></li></ul>
    </section>
    <section className={styles.formPanel} aria-labelledby="login-title">
      <div className={styles.signupPrompt}><span>Ainda não tem uma conta?</span><Link href={destination ? `/cadastro/cliente?${new URLSearchParams({next:destination})}` : "/cadastro"}>Criar conta gratuita</Link></div>
      <div className={styles.formPosition}><div className={styles.formContent}>
        <Link href="/" className={styles.formBrand} aria-label="DecPro — início"><Brand /></Link>
        <header className={styles.welcome}><h2 id="login-title">Bem-vinda!</h2><p>Faça seu login para acessar sua conta.</p></header>
        <LoginForm action={login} destination={destination} />
      </div></div>
    </section>
  </main>;
}
