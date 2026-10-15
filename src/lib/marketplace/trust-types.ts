export type Trust = {
  rating: number | null; review_count: number; distribution: Record<string, number>;
  verified: boolean; document_verified: boolean; email_verified: boolean; phone_verified: boolean;
  verification_status: string; completed_events: number; response_sample: number;
  response_rate: number | null; response_hours: number | null;
  date?: string | null; availability?: string;
};
export type Review = { id: string; rating: number; comment: string; created_at: string; edited_at?: string | null; reply: string | null; reply_at?: string | null; verified?: boolean; status?: string; reply_hidden?: boolean };
export const availabilityLabel = (state?: string) => state === "available" ? "Disponível na sua data" : state === "unavailable" ? "Indisponível na sua data" : "Disponibilidade não informada";
export const verificationLabels: Record<string, string> = { unverified: "Não verificado", pending: "Em análise", verified: "Verificado", rejected: "Solicitação rejeitada" };
