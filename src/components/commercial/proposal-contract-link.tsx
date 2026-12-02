import Link from "next/link";
import s from "./commercial.module.css";
export function ProposalContractLink({ id }: { id?: string }) {
  return id ? <p className={s.snapshotNotice}>Proposta aceita · <Link href={`/cliente/gastos/${id}`}>Ver registro e pagamentos →</Link></p> : <p className={s.snapshotNotice}>Proposta aceita · O valor da versão aceita já compromete seu orçamento. <Link href="/cliente/gastos">Ver gastos →</Link></p>;
}
