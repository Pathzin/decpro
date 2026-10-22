import Link from "next/link";
import s from "./commercial.module.css";
export function ProposalContractLink({ id }: { id?: string }) {
  return id ? <p className={s.snapshotNotice}>Proposta aceita · <Link href={`/cliente/gastos/${id}`}>Ver contrato e pagamentos →</Link></p> : <p className={s.snapshotNotice}>Proposta aceita · Contrato pendente. O profissional dará continuidade aos próximos detalhes.</p>;
}
