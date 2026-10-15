"use server";
import { requireActiveWorkspace } from "@/lib/workspace/access";
import { isResource } from "@/lib/workspace/catalog";
import { searchRelations } from "@/lib/workspace/queries";
export async function findRelations(resource: string,term: string) {
  if (!isResource(resource) || typeof term !== "string" || term.length>100) return [];
  return searchRelations(await requireActiveWorkspace(),resource,term);
}
