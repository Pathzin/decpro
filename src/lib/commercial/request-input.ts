import { validDate } from "@/lib/workspace/validation";
import { brazilianStates } from "@/lib/marketplace/profile-options";

export function quoteRequestInput(form: FormData) {
  const text = (name: string, max: number) => {
    const raw = form.get(name);
    if (raw !== null && (typeof raw !== "string" || raw.length > max)) throw Error("Há campos muito longos ou inválidos na solicitação.");
    return typeof raw === "string" ? raw.trim() : "";
  };
  const data = { service: text("service", 500), event_type: text("event_type", 100), event_date: text("event_date", 10), city: text("city", 100), state: text("state", 2).toUpperCase(), guests: text("guests", 7), budget: text("budget", 20), notes: text("notes", 4000) };
  if (!data.service || !data.event_type || data.city.length < 2 || !brazilianStates.includes(data.state)) throw Error("Informe o serviço, tipo do evento, cidade e uma UF válida.");
  if (data.event_date && !validDate(data.event_date)) throw Error("Informe uma data válida.");
  if (data.guests && (!/^\d{1,7}$/.test(data.guests) || Number(data.guests) > 1000000)) throw Error("Informe uma quantidade válida de convidados.");
  if (data.budget && (!/^\d+(\.\d{1,2})?$/.test(data.budget) || Number(data.budget) > 100000000)) throw Error("Informe um orçamento válido, com até duas casas decimais.");
  let details: unknown;
  try { details = JSON.parse(text("service_details", 16384) || "{}"); } catch { throw Error("Confira os detalhes do serviço."); }
  if (!details || typeof details !== "object" || Array.isArray(details) || Object.values(details).some(value => typeof value !== "string" || value.length > 4000)) throw Error("Confira os detalhes do serviço.");
  const result = { ...data, service_details: details as Record<string, string> };
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > 16384) throw Error("Reduza o tamanho das observações e dos detalhes do serviço.");
  return result;
}
