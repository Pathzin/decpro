import { lookupCnpj } from "@/lib/cnpj-lookup";
import s from "./admin.module.css";

const date = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-").reverse().join("/") : value || "—";

/** Approval aid: compares the registered document with the public CNPJ registry. */
export async function CnpjCheck({ document, companyName }: { document: string | null; companyName: string }) {
  const result = await lookupCnpj(document);
  const note = {
    cpf: "Cadastro com CPF. Não existe consulta pública de CPF; apenas os dígitos verificadores foram validados. Confirme a identidade pelo contato informado.",
    invalid: "O documento informado não é um CPF ou CNPJ válido.",
    not_found: "CNPJ não encontrado na base pública da Receita Federal. Desconfie do cadastro antes de liberar.",
    unavailable: "Não foi possível consultar a Receita Federal agora. Tente recarregar a página em instantes.",
  };
  return <section className={s.card} aria-labelledby="cnpj-check-title">
    <h2 id="cnpj-check-title">Verificação do documento</h2>
    {result.kind !== "found"
      ? <p><span className={s.badge} data-status={result.kind === "not_found" || result.kind === "invalid" ? "blocked" : undefined}>{result.kind === "cpf" ? "CPF" : result.kind === "not_found" ? "CNPJ não encontrado" : result.kind === "invalid" ? "Documento inválido" : "Consulta indisponível"}</span> {note[result.kind]}</p>
      : <>
        <p><span className={s.badge} data-status={result.active ? "active" : "blocked"}>CNPJ {result.active ? "existe e está ativo" : `existe · situação ${result.status.toLowerCase()}`}</span></p>
        <dl className={s.details}>{[["Razão social", result.legalName], ["Nome fantasia", result.tradeName], ["Nome informado no cadastro", companyName], ["Situação cadastral", result.status], ["Abertura", date(result.openedAt)], ["Atividade principal", result.activity], ["Município", [result.city, result.state].filter(Boolean).join(" - ")]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}</dl>
        <p>Fonte: Receita Federal, via BrasilAPI (consulta pública e gratuita). Confira se a razão social e o município batem com os dados do cadastro.</p>
      </>}
  </section>;
}
