"use client";
import { Brand } from "@/components/brand";


export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="auth-shell"><section className="auth-card"><Brand size="auth" /><h1>Vamos tentar novamente</h1><p className="auth-description">Não foi possível carregar os dados de acesso. Tente novamente em instantes.</p><button className="primary-button" onClick={reset}>Tentar novamente</button></section></main>;
}
