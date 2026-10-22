import { pageNumber, type AdminParams } from "@/lib/admin-data";

export function adminPageHref(path: string, params: AdminParams, key: string, page: number) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) if (typeof value === "string") query.set(name, value);
  query.set(key, String(Math.max(1, Math.min(100000, page))));
  return `${path}?${query}`;
}

export function adminPagination(total: number, params: AdminParams, key = "page", pageSize = 25) {
  const page = pageNumber({ page: params[key] }), pages = Math.max(1, Math.ceil(total / pageSize));
  return { page, pages, from: total && page <= pages ? (page - 1) * pageSize + 1 : 0, to: Math.min(page * pageSize, total) };
}
