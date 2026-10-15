"use client";

import { useState } from "react";
import { ActionForm, type FormAction } from "@/components/action-form";
import styles from "./login.module.css";

function FieldIcon({ name }: { name: "email" | "lock" | "eye" | "eye-off" }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === "email" && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 6 9 7 9-7" /></>}
    {name === "lock" && <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V6a4 4 0 0 1 8 0v4M12 15v2" /></>}
    {(name === "eye" || name === "eye-off") && <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{name === "eye-off" && <path d="m3 3 18 18" />}</>}
  </svg>;
}

export function LoginForm({ action, destination }: { action: FormAction; destination?: string | null }) {
  const [showPassword, setShowPassword] = useState(false);
  return <ActionForm action={action} submitLabel="Entrar" className={styles.form}>
    {destination && <input type="hidden" name="next" value={destination}/>}
    <div className={styles.field}><label htmlFor="login-email">E-mail</label><div className={styles.inputWrap}><span className={styles.fieldIcon}><FieldIcon name="email" /></span><input id="login-email" name="email" type="email" autoComplete="email" placeholder="seu@email.com" required maxLength={254} /></div></div>
    <div className={styles.field}><label htmlFor="login-password">Senha</label><div className={styles.inputWrap}><span className={styles.fieldIcon}><FieldIcon name="lock" /></span><input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Sua senha" required minLength={1} maxLength={1024} /><button className={styles.passwordToggle} type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"} aria-pressed={showPassword} aria-controls="login-password"><FieldIcon name={showPassword ? "eye" : "eye-off"} /></button></div></div>
    <div className={styles.options}><label className={styles.remember}><input type="checkbox" name="remember" /><span>Lembrar de mim</span></label><details className={styles.recovery}><summary>Esqueceu sua senha?</summary><p>Para recuperar seu acesso, entre em contato com a administração do DecPro.</p></details></div>
  </ActionForm>;
}
