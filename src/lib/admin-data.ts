import "server-only";
import { cache } from "react";
import { requireAdmin } from "@/lib/admin";
import { requireSensitiveAdmin } from "@/lib/admin-sensitive";
import { parseOrganizations } from "@/lib/admin-organizations";
export const adminIdentity = cache(requireAdmin);
export type AdminParams = Record<string, string | string[] | undefined>;
export type Metrics = {
    companies: number;
    active: number;
    pending: number;
    blocked: number;
    users: number;
    clients: number;
    events: number;
    awaiting_payment: number;
    ready: number;
    paid: number;
    revenue: number;
    plans: {
        plan: string;
        count: number;
    }[];
    growth: {
        month: string;
        companies: number;
    }[];
};
export type Person = {
    id: string;
    name: string | null;
    email: string | null;
    phone?: string | null;
    company: string | null;
    role?: string;
    status: string | null;
    created_at: string;
};
export function value(params: AdminParams, key: string) { const v = params[key]; return typeof v === "string" ? v.slice(0, 100) : ""; }
export function pageNumber(params: AdminParams) { return Math.min(100000, Math.max(1, Math.floor(Number(value(params, "page"))) || 1)); }
export function dateValue(params: AdminParams, key: string) { const v = value(params, key); return /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) ? v : null; }
export async function adminRpc<T>(name: string, args: Record<string, unknown> = {}) { const sensitive = name === "decpro_admin_trust_page" && args.p_kind !== "reviews"; const { supabase } = sensitive ? await requireSensitiveAdmin(`/daniel/olimbo@@/decpro22/verificacoes?${new URLSearchParams({ page: String(args.p_page || 1), status: String(args.p_status || "pending") })}`) : await adminIdentity(); const { data, error } = await supabase.rpc(name, args); if (error)
    throw new Error("Consulta administrativa indisponível. Verifique a aplicação da migration do painel."); return data as T; }
export const adminMetrics = cache(async (from: string | null = null, until: string | null = null) => adminRpc<Metrics>("decpro_admin_metrics", { p_from: from, p_until: until }));
export async function companies(params: AdminParams, extra: Record<string, unknown> = {}) {
    const result = await adminRpc<{
        total: number;
        rows: unknown[];
    }>("decpro_admin_companies", { p_page: pageNumber(params), p_search: value(params, "q"), p_status: value(params, "status"), p_payment: value(params, "payment"), p_plan: value(params, "plan"), p_from: dateValue(params, "from"), p_until: dateValue(params, "until"), ...extra });
    return { total: result.total, rows: parseOrganizations(result.rows) };
}
export const currency = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);
export const adminDate = (date: string | null) => date ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date(date)) : "—";
export const accessLabel = (status: string | null) => ({ active: "Ativa", pending: "Pendente", blocked: "Bloqueada" }[status || ""] || "Sem empresa");
export const adminPayment = (status: string | null) => ({ awaiting_plan: "Plano não escolhido", awaiting_payment: "Aguardando pagamento", paid: "Pagamento confirmado", cancelled: "Cancelado" }[status || "awaiting_plan"] || "Não informado");
