import Image from "next/image";
import type {Viewport} from "next";
import Link from "next/link";
import {AccountChoice} from "@/components/account-choice";
import {Brand} from "@/components/brand";
import s from "./account-page.module.css";

export const viewport:Viewport={viewportFit:"cover"};

export default function ChooseAccount(){
 return <main className={`${s.page} mono-public`} aria-labelledby="account-choice-title" data-account-page>
  <aside className={s.photoPanel}>
   <Image className={s.photo} src="/images/login-wedding.webp" alt="" fill sizes="(max-width: 900px) 100vw, 50vw" preload/>
   <Link href="/" className={s.storyBrand}><Brand size="auth" mono/></Link>
   <div className={s.story}>
    <p className={s.storyEyebrow}>CADA DETALHE TEM UMA HISTÓRIA</p>
    <h2>Grandes eventos<br/>nascem de<br/>grandes parcerias.</h2>
    <p className={s.storyDescription}>Organização, talento e tranquilidade<br/>para transformar sonhos em<br/>experiências extraordinárias.</p>
   </div>
  </aside>
  <div className={s.formPanel}>
   <Link href="/" className={s.formBrand}><Brand size="auth" mono/></Link>
   <section className={s.card}>
    <p className={s.cardEyebrow}>GESTÃO COM DELICADEZA</p>
    <h1 id="account-choice-title">Como você pretende usar<br/>o DecPro?</h1>
    <p className={s.description}>Escolha a experiência que combina com seu momento.</p>
    <div className={s.form}><AccountChoice appearance="registration"/></div>
    <p className={s.signIn}><Link href="/entrar">Já tenho uma conta</Link></p>
   </section>
  </div>
 </main>;
}
