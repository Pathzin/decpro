// Published versions of /termos and /privacidade. Bump the date on any material change
// so new acceptances record which text the person saw.
export const LEGAL_VERSIONS = { terms: "2026-11-30", privacy: "2026-11-30" } as const;

export const LEGAL_ACCEPT_ERROR = "Para criar a conta, aceite os Termos de uso e confirme que leu a Política de Privacidade.";

export function acceptedLegal(data: FormData) {
  return data.get("legal_accept") === "on";
}
