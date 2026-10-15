import "server-only";

export type AdminOrganization = {
  id: string;
  name: string;
  ownerName: string | null;
  ownerEmail: string | null;
  documentNumber: string | null;
  phone: string | null;
  officeAddress: string | null;
  subscriptionPlan: string | null;
  paymentStatus: string | null;
  paymentApprovedAt: string | null;
  createdAt: string;
  status: string;
};

// Keep the existing RPC's presentation aliases at this single boundary.
export function parseOrganizations(data: unknown): AdminOrganization[] {
  if (!Array.isArray(data)) throw new Error("Resposta inválida da listagem de empresas.");
  return data.map((row: Record<string, unknown>) => {
    const id = row.organization_id ?? row.id;
    const name = row.organization_name ?? row.name;
    const createdAt = row.organization_created_at ?? row.created_at;
    const status = row.organization_status ?? row.status;
    const ownerName = row.owner_full_name ?? row.owner_name ?? row.responsible_name ?? row.full_name;
    const ownerEmail = row.owner_email ?? row.responsible_email ?? row.email;
    const documentNumber = row.document_number ?? row.organization_document_number;
    const phone = row.phone ?? row.organization_phone;
    const officeAddress = row.office_address ?? row.organization_office_address;
    const subscriptionPlan = row.subscription_plan;
    const paymentStatus = row.payment_status;
    const paymentApprovedAt = row.payment_approved_at;
    if (typeof id !== "string" || typeof name !== "string" || typeof createdAt !== "string" || !Number.isFinite(Date.parse(createdAt)) || typeof status !== "string") {
      throw new Error("As colunas da RPC administrativa não correspondem à listagem de empresas.");
    }
    return { id, name, createdAt, status, ownerName: typeof ownerName === "string" ? ownerName : null, ownerEmail: typeof ownerEmail === "string" ? ownerEmail : null, documentNumber: typeof documentNumber === "string" ? documentNumber : null, phone: typeof phone === "string" ? phone : null, officeAddress: typeof officeAddress === "string" ? officeAddress : null, subscriptionPlan: typeof subscriptionPlan === "string" ? subscriptionPlan : null, paymentStatus: typeof paymentStatus === "string" ? paymentStatus : null, paymentApprovedAt: typeof paymentApprovedAt === "string" ? paymentApprovedAt : null };
  });
}
