import { definitions, type Resource } from "./catalog";
import {phoneE164,validDocument,validPersonName} from "@/lib/registration-fields";
export const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const parsed = new Date(value + "T12:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
export function validateRecord(resource: Resource, data: FormData) {
  const result: Record<string, string | number | null> = {};
  for (const field of definitions[resource].fields) {
    if (field.type === "image") continue;
    const value = String(data.get(field.name) ?? "").trim();
    if (!value) {
      if (field.required) throw new Error(`Preencha ${field.label.toLowerCase()}.`);
      result[field.name] = null; continue;
    }
    if (value.length > (field.type === "textarea" ? 5000 : 500)) throw new Error(`${field.label}: texto muito longo.`);
    if (field.relation && !uuid(value)) throw new Error("Selecione um registro válido.");
    if (field.options && !field.options.includes(value)) throw new Error("Selecione uma opção válida.");
    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error("Informe um e-mail válido.");
    if (field.type === "date" && !validDate(value)) throw new Error("Informe uma data válida.");
    if (field.type === "time" && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) throw new Error("Informe um horário válido.");
    if (field.type === "number") {
      if (!/^\d+(\.\d+)?$/.test(value)) throw new Error(`${field.label}: valor inválido. Informe somente números.`);
      const number = Number(value);
      if (!Number.isFinite(number) || number < (field.min ?? 0) || number > (field.max ?? 100000000) || (field.integer && !Number.isSafeInteger(number))) throw new Error(`${field.label}: valor inválido.`);
      result[field.name] = field.integer ? number : Math.round(number * 100) / 100;
    } else result[field.name] = value;
  }
  if (resource === "inventory_reservations" && String(result.end_date) < String(result.start_date)) throw new Error("O fim da reserva deve ser igual ou posterior ao início.");
  if (resource === "event_colors" && !/^#[a-f\d]{6}$/i.test(String(result.hex))) throw new Error("Use uma cor HEX com seis dígitos.");
  if (resource === "clients" && result.document_number && (!/^\d{11}$/.test(String(result.document_number).replace(/\D/g, ""))||!validDocument(String(result.document_number)))) throw new Error("Informe um CPF válido com 11 dígitos.");
  if(resource==="clients"&&result.full_name&&!validPersonName(String(result.full_name)))throw new Error("Informe um nome pessoal válido.");
  for(const key of ["phone","whatsapp"]){if(result[key]){const phone=phoneE164(String(result[key]));if(!phone)throw new Error("Informe um telefone válido com DDD e somente números.");result[key]=phone;}}
  if (resource === "suppliers" && result.website && !/^https:\/\//i.test(String(result.website))) throw new Error("O site deve começar com https://.");
  if (resource === "suppliers" && result.whatsapp && !/^[+\d()\-\s]+$/.test(String(result.whatsapp))) throw new Error("Informe um WhatsApp válido.");
  if (resource === "suppliers" && result.whatsapp && (String(result.whatsapp).replace(/\D/g, "").length < 10 || String(result.whatsapp).replace(/\D/g, "").length > 15)) throw new Error("Informe o WhatsApp com DDD.");
  if (resource === "transactions") { if (result.status === "pago" && !result.paid_on) throw new Error("Informe a data de pagamento."); if (result.status !== "pago") result.paid_on = null; }
  return result;
}
export function reservedPeak(reservations: { start_date: string; end_date: string; quantity: number }[], start: string, end: string) {
  const points: Record<number, number> = {};
  for (const reservation of reservations) {
    if (reservation.start_date > end || reservation.end_date < start) continue;
    const from = new Date((reservation.start_date < start ? start : reservation.start_date) + "T12:00:00Z").getTime();
    const last = reservation.end_date > end ? end : reservation.end_date;
    const next = new Date(last + "T12:00:00Z"); next.setUTCDate(next.getUTCDate() + 1);
    const until = next.getTime();
    points[from] = (points[from] || 0) + reservation.quantity;
    points[until] = (points[until] || 0) - reservation.quantity;
  }
  let current = 0, peak = 0;
  for (const key of Object.keys(points).map(Number).sort((a, b) => a - b)) { current += points[key]; peak = Math.max(peak, current); }
  return peak;
}
