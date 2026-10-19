import {normalizePhone} from "@/lib/formatters";
import {validPersonName} from "@/lib/registration-fields";
import { uuid, validDate } from "@/lib/workspace/validation";
export type Category = { id: string; name: string };
export type IntakeOption = { kind: string; id: string; label: string };
export type ClientOption = { id: string; full_name: string | null; phone: string | null; email: string | null; linked_user_id: string | null };
export type Recommendation = { is_demo?:boolean; public_slug?:string; trust?: import("@/lib/marketplace/trust-types").Trust; date_availability?: string; search_date?: string|null; id: string; company_name: string; professional_name: string; category_id: string; city: string; state: string; description: string; starting_price: number | null; partner: boolean; whatsapp: string | null };
export type ContractInput = { enabled: boolean; description: string; total: string; deposit: string; paid: string; contract_date: string; due_date: string; payment_date: string; notes: string };
export type ServiceInput = { state: string; provider_id: string; name: string; company_name: string; phone: string; email: string; address: string; city: string; state_code: string; value: string; notes: string; contract: ContractInput };
export type Intake = { request_id: string; service_details?: Record<string,string>; client: Record<string, string | boolean>; event: Record<string, string>; services: Record<string, ServiceInput>; palette: { name: string; hex: string }[] };
export const emptyContract = (): ContractInput => ({ enabled: false, description: "", total: "", deposit: "", paid: "", contract_date: "", due_date: "", payment_date: "", notes: "" });
export const emptyService = (): ServiceInput => ({ state: "missing", provider_id: "", name: "", company_name: "", phone: "", email: "", address: "", city: "", state_code: "", value: "", notes: "", contract: emptyContract() });
export function normalizeCpf(input: string) {
  if (!input.trim()) return "";
  if (/[^\d.\-\s]/.test(input)) throw new Error("Informe um CPF válido.");
  const digits = input.replace(/\D/g, "");
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) throw new Error("Informe um CPF válido.");
  for (const position of [9, 10]) {
    const sum = digits.slice(0, position).split("").reduce((total, digit, index) => total + Number(digit) * (position + 1 - index), 0);
    if ((sum * 10 % 11 % 10) !== Number(digits[position])) throw new Error("Informe um CPF válido.");
  }
  return digits;
}
const boundedText = (value: unknown, max = 500) => { if (typeof value !== "string" || value.length > max) throw new Error("Confira os textos informados."); return value.trim(); };
function fields(input: unknown, names: string[], numeric: string[] = [], dates: string[] = [], times: string[] = []) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Confira os dados desta etapa.");
  const source = input as Record<string, unknown>, result: Record<string, string> = {};
  for (const key of names) {
    const value = boundedText(source[key] ?? "", key === "notes" ? 4000 : 500);
    if (numeric.includes(key) && value && (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100000000 || !/^\d+(\.\d{1,2})?$/.test(value))) throw new Error("Informe valores numéricos válidos, com até duas casas decimais.");
    if (dates.includes(key) && value && !validDate(value)) throw new Error("Informe datas válidas.");
    if (times.includes(key) && value && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) throw new Error("Informe horários válidos.");
    if (key === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error("Informe um e-mail válido.");
    if (((key === "state" && !names.includes("provider_id")) || key === "state_code") && value && !/^[A-Za-z]{2}$/.test(value)) throw new Error("Informe a UF com duas letras.");
    result[key] = value;
  }
  return result;
}
export function validateIntake(input: unknown, finalize: boolean): Intake {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Confira os dados do evento.");
  const data = input as Record<string, unknown>;
  const request = boundedText(data.request_id); if (!uuid(request)) throw new Error("Identificador do atendimento inválido.");
  const client = fields(data.client, ["id", "full_name", "phone", "whatsapp", "email", "document_number", "city", "state", "address", "notes"]);
  if (client.id && !uuid(client.id)) throw new Error("Selecione um cliente válido.");
  client.document_number = normalizeCpf(client.document_number);
  if(!client.id&&client.full_name&&!validPersonName(client.full_name))throw Error("Informe um nome pessoal válido, sem números.");
  for(const key of ["phone","whatsapp"])client[key]=normalizePhone(client[key]);
  const event = fields(data.event, ["name", "event_type", "event_date", "event_time", "end_time", "city", "state", "venue", "address", "guest_count", "expected_budget", "theme", "client_source", "commercial_stage", "notes"], ["guest_count", "expected_budget"], ["event_date"], ["event_time", "end_time"]);
  if (event.guest_count && !Number.isSafeInteger(Number(event.guest_count))) throw new Error("Informe uma quantidade inteira de convidados.");
  if (event.end_time && event.event_time && event.end_time <= event.event_time) throw new Error("O horário final deve ser posterior ao inicial.");
  if (finalize && ((!client.id && !client.full_name) || !event.name || !event.event_date || !event.event_type)) throw new Error("Informe cliente, título, tipo e data do evento para concluir.");
  const services: Record<string, ServiceInput> = {};
  if (!data.services || typeof data.services !== "object" || Array.isArray(data.services) || Object.keys(data.services).length > 200) throw new Error("Confira os serviços do evento.");
  for (const [category, raw] of Object.entries(data.services)) {
    if (!/^[a-z_]{2,40}$/.test(category) || ["__proto__", "constructor", "prototype"].includes(category)) throw new Error("Categoria inválida.");
    const service = fields(raw, ["state", "provider_id", "name", "company_name", "phone", "email", "address", "city", "state_code", "value", "notes"], ["value"]);
    // 'state' is the service answer here; the geographic UF is state_code.
    if (!["defined", "missing", "evaluating", "not_needed"].includes(service.state)) throw new Error("Selecione o estado do serviço.");
    if (service.provider_id && !uuid(service.provider_id)) throw new Error("Fornecedor inválido.");
    const source = raw as Record<string, unknown>;
    const contract = fields(source.contract ?? {}, ["description", "total", "deposit", "paid", "contract_date", "due_date", "payment_date", "notes"], ["total", "deposit", "paid"], ["contract_date", "due_date", "payment_date"]);
    const enabled = (source.contract as Record<string, unknown> | undefined)?.enabled === true;
    if (finalize && enabled && (service.state !== "defined" || (!service.name && !service.provider_id) || Number(contract.total) <= 0 || Number(contract.paid || 0) > Number(contract.total) || Number(contract.deposit || 0) > Number(contract.total) || (Number(contract.paid || 0) < Number(contract.total) && !contract.due_date))) throw new Error("Confira fornecedor, valores e vencimento do contrato existente.");
    services[category] = { ...service, contract: { ...contract, enabled } } as ServiceInput;
  }
  if (!Array.isArray(data.palette) || data.palette.length > 12) throw new Error("Use até doze cores na paleta.");
  const palette = data.palette.map(color => { const value = fields(color, ["name", "hex"]); if (!/^#[a-f\d]{6}$/i.test(value.hex)) throw new Error("Use cores HEX válidas."); return { name: value.name, hex: value.hex }; });
  if(data.service_details!==undefined&&(!data.service_details||typeof data.service_details!=="object"||Array.isArray(data.service_details)||Object.keys(data.service_details).length>40))throw Error("Confira os detalhes do serviço.");
  const service_details=Object.fromEntries(Object.entries(data.service_details||{}).map(([key,value])=>[key,boundedText(value,4000)]));
  return { service_details, request_id: request, client: { ...client, link_account: (data.client as Record<string, unknown>).link_account === true }, event, services, palette };
}
