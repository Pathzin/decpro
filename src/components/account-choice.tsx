"use client";
import { useState } from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import styles from "./account-choice.module.css";
export function AccountChoice({selected,appearance}: {selected?: "professional" | "client";appearance?:"registration"}) {
  const router=useRouter();
  const [value,setValue] = useState<string>(selected ?? "professional");
  return <fieldset className={`${styles.choices}${appearance==="registration"?` ${styles.registration}`:""}`}><legend>Tipo de conta</legend>{[["professional","Sou profissional","/para-fornecedores/cadastro"],["client","Sou cliente","/cadastro/cliente"]].map(([id,label,href])=><label key={id} className={styles.choice} data-selected={value === id}><input type="radio" name="account_choice" value={id} checked={value === id} onChange={()=>{setValue(id);if(selected&&id!==selected)router.push(href);}}/>{appearance==="registration"?<><span className={styles.accountIcon} aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">{id==="professional"?<><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 11l10 4 10-4M10 13v3h4v-3"/></>:<><circle cx="12" cy="7" r="4"/><path d="M3 22v-2a9 9 0 0 1 18 0v2Z"/></>}</svg></span><span className={styles.accountCopy}><strong>{label}</strong><small>{id==="professional"?"Organize seus serviços, conecte-se com clientes e faça seu negócio crescer.":"Encontre profissionais incríveis para o seu evento dos sonhos."}</small></span></>:<span>{label}</span>}{selected && value === id && <span aria-hidden="true">✓</span>}{!selected&&<Link href={href} onClick={()=>setValue(id)}>Continuar →<span className="sr-only"> {label}</span></Link>}</label>)}</fieldset>;
}
