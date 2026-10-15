"use client";
import Link from "next/link";
import s from "@/components/marketplace/portal.module.css";

export default function ClientError({ reset }: { reset: () => void }) {
  return <section className={s.card} role="alert">
    <h2>Não foi possível carregar esta página</h2>
    <p className={s.muted}>Confira sua conexão e tente novamente.</p>
    <div className={s.actions}><button className={s.button} onClick={reset}>Tentar novamente</button><Link href="/cliente">Voltar ao início</Link></div>
  </section>;
}
