import {signedImages} from "@/lib/workspace/signed-images";
import { thumbnailPath } from "./images";
import "server-only";
import { notFound } from "next/navigation";
import { requireActiveWorkspace } from "./access";
import { definitions, type Resource, type Row } from "./catalog";
import { uuid } from "./validation";
import { recordColumns } from "./pagination";
export type Workspace = Awaited<ReturnType<typeof requireActiveWorkspace>>;
export async function listRecords(workspace: Workspace, resource: Resource, parent?: { field: string; id: string }, filters: Record<string, string> = {}) {
  let query = workspace.supabase.from(resource).select(recordColumns(resource)).eq("organization_id", workspace.organization.id);
  if (resource === "event_tasks") query = query.order("sort_order", { ascending: true });
  query = query.order("created_at", { ascending: false }).order("id");
  if (parent) query = query.eq(parent.field, parent.id);
  for (const [field, id] of Object.entries(filters)) query = query.eq(field, id);
  const {data,error} = await query.limit(24);
  if (error) throw new Error("Não foi possível carregar os dados.");
  return (data || []) as unknown as Row[];
}
export async function getRecord(workspace: Workspace, resource: Resource, id: string) {
  if (!uuid(id)) notFound();
  const { data, error } = await workspace.supabase.from(resource).select(recordColumns(resource)).eq("organization_id", workspace.organization.id).eq("id", id).maybeSingle();
  if (error) throw new Error("Não foi possível carregar este registro.");
  if (!data) notFound();
  return data as unknown as Row;
}
export async function relationOptions(workspace: Workspace, resource: Resource, rows: Row[] = []) {
  const fields = definitions[resource].fields.filter(f => f.relation);
  const pairs = await Promise.all([...new Set(fields.map(f => f.relation!))].map(async relation => {
    const ids = [...new Set(fields.filter(f => f.relation === relation).flatMap(f => rows.map(row => String(row[f.name] || ""))).filter(uuid))];
    const [initial,selected] = await Promise.all([searchRelations(workspace,relation),ids.length ? searchRelations(workspace,relation,"",ids) : Promise.resolve([])]);
    return [relation,[...new Map([...initial,...selected].map(row => [row.id,row])).values()]] as const;
  }));
  return Object.fromEntries(pairs) as Partial<Record<Resource,Row[]>>;
}
export async function searchRelations(workspace: Workspace,resource: Resource,term = "",ids: string[] = []) {
  const name = definitions[resource].name;
  let query = workspace.supabase.from(resource).select(`id,organization_id,${name}${resource === "suppliers" ? ",whatsapp" : ""}`).eq("organization_id",workspace.organization.id);
  if (ids.length) query = query.in("id",ids.slice(0,50));
  else if (term.trim()) query = query.ilike(name,`%${term.slice(0,100).replace(/[%_\\]/g," ")}%`);
  const {data,error} = await query.order(name).limit(30);
  if (error) throw new Error("Não foi possível consultar os vínculos.");
  return (data || []) as unknown as Row[];
}
export async function imageUrls(workspace: Workspace,paths: unknown[]) {
  const allowed = [...new Set(paths.filter((p): p is string => typeof p === "string" && p.startsWith(workspace.organization.id+"/") && !p.includes("..")))];
  if (!allowed.length) return new Map<string,string>();
  const {data,error} = await signedImages(workspace.supabase,"decpro-assets",allowed.map(thumbnailPath),600);
  if (error) return new Map<string,string>();
  return new Map((data || []).filter(item => item.path && item.signedUrl).map(item => [allowed.find(path => thumbnailPath(path) === item.path)!,item.signedUrl]));
}
export async function workspaceRpc<T>(workspace: Workspace,name: string,parameters: Record<string,unknown> = {}) {
  const {data,error} = await workspace.supabase.rpc(name,{p_organization_id:workspace.organization.id,...parameters});
  if (error) throw new Error("Não foi possível consultar o resumo. Confira a atualização do banco.");
  return data as T;
}
export type FinancialTotals = {revenues:number;expenses:number;received:number;pending:number};
export async function financialTotals(workspace: Workspace,eventId?: string) { return workspaceRpc<FinancialTotals>(workspace,"decpro_financial_summary",{p_event_id:eventId || null}); }
export async function countRecords(workspace: Workspace,resource: Resource,filters: Record<string,string> = {}) {
  let query = workspace.supabase.from(resource).select("id",{head:true,count:"exact"}).eq("organization_id",workspace.organization.id);
  for (const [field,value] of Object.entries(filters)) query = query.eq(field,value);
  const {count,error} = await query;
  if (error) throw new Error("Não foi possível consultar o resumo.");
  return count || 0;
}
export async function imageUrl(workspace: Workspace, path: unknown) {
  if (typeof path !== "string" || !path.startsWith(workspace.organization.id + "/") || path.includes("..") || /[\\%]/.test(path)) return null;
  const { data, error } = await workspace.supabase.storage.from("decpro-assets").createSignedUrl(path, 600);
  if (error) return null;
  return data.signedUrl;
}
