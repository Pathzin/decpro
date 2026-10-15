"use client";
import s from "@/components/admin/admin.module.css";
export default function AdminError({ reset }: {
    reset: () => void;
}) { return <div className={s.error}><h2>Não foi possível carregar os dados administrativos.</h2><p>Verifique a conexão e a aplicação da migration do painel.</p><button type="button" onClick={reset}>Tentar novamente</button></div>; }
