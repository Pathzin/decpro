import "server-only";
import { digits, validDocument } from "@/lib/registration-fields";

export type CnpjCheck =
  | { kind: "cpf" } | { kind: "invalid" } | { kind: "not_found" } | { kind: "unavailable" }
  | { kind: "found"; cnpj: string; legalName: string; tradeName: string; status: string; active: boolean; openedAt: string; activity: string; city: string; state: string };

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

/** Parses a BrasilAPI CNPJ response (https://brasilapi.com.br, open source and free). */
export function parseCnpj(cnpj: string, data: Record<string, unknown>): CnpjCheck {
  const status = text(data.descricao_situacao_cadastral);
  return { kind: "found", cnpj, legalName: text(data.razao_social), tradeName: text(data.nome_fantasia), status: status || "Não informada", active: status.toUpperCase() === "ATIVA", openedAt: text(data.data_inicio_atividade), activity: text(data.cnae_fiscal_descricao), city: text(data.municipio), state: text(data.uf) };
}

/** Public registry data for a company document, for the admin approval review.
 *  CPFs are never sent anywhere: only their check digits are validated. */
export async function lookupCnpj(document: string | null | undefined): Promise<CnpjCheck> {
  const number = digits(document || "");
  if (number.length === 11) return { kind: "cpf" };
  if (number.length !== 14 || !validDocument(number)) return { kind: "invalid" };
  try {
    const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${number}`, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (response.status === 404 || response.status === 400) return { kind: "not_found" };
    if (!response.ok) return { kind: "unavailable" };
    return parseCnpj(number, await response.json() as Record<string, unknown>);
  } catch {
    return { kind: "unavailable" };
  }
}
