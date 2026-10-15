import "server-only";
import { definitions, type Resource, type Row } from "./catalog";
import type { Workspace } from "./queries";
export const PAGE_SIZE = 24;
export type QuerySearch = Record<string,string | string[] | undefined>;
export function recordColumns(resource: Resource) { return [...new Set(["id","organization_id","created_at","updated_at",...definitions[resource].fields.map(f => f.name),...(resource === "quotes" ? ["subtotal","total","is_commercial","proposal_state"] : resource === "quote_items" ? ["total"] : resource === "events" ? ["is_draft","city","state","client_source","commercial_stage"] : resource === "clients" ? ["is_draft","linked_user_id"] : resource === "supplier_requests" ? ["lead_id","provider_id"] : resource === "transactions" ? ["source_contract_id"] : resource === "event_tasks" ? ["category_id","service_state"] : [])])].join(","); }
export async function pagedRecords(workspace: Workspace,resource: Resource,search: QuerySearch = {},parent?: {field:string;id:string},filters: Record<string,string> = {}) {
  const page = Math.min(100000,Math.max(1,Math.floor(Number(search["page_"+resource] || search.page) || 1)));
  let query = workspace.supabase.from(resource).select(recordColumns(resource),{count:"exact"}).eq("organization_id",workspace.organization.id);
  if (parent) query = query.eq(parent.field,parent.id);
  for (const [field,value] of Object.entries(filters)) query = query.eq(field,value);
  const term = String(search.q || "").slice(0,100).replace(/[%_*(),\\"]/g," ").trim();
  if (term && definitions[resource].search.length) query = query.or(definitions[resource].search.map(field => `${field}.ilike.%${term}%`).join(","));
  for (const field of ["category","status"]) if (search[field] && definitions[resource].fields.some(f => f.name === field)) query = query.eq(field,String(search[field]));
  if (resource === "event_tasks") query = query.order("sort_order");
  const {data,error,count} = await query.order("created_at",{ascending:false}).order("id").range((page-1)*PAGE_SIZE,page*PAGE_SIZE-1);
  if (error) throw new Error("Não foi possível consultar a listagem.");
  return {rows:(data || []) as unknown as Row[],total:count || 0,page,pageSize:PAGE_SIZE};
}
