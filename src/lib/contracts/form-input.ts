// Reject overlong/ambiguous fields before sending any mutation. A valid prefix
// must never turn a different date, amount or identifier into an accepted one.
const limits: Record<string, number> = {
  contract_id: 36, payment_id: 36, installment_id: 36, request_key: 36,
  quote_id: 36, client_id: 36, event_id: 36, supplier_id: 36, assigned_to: 36,
  hash: 64, operation: 20, status: 20, date: 10, payment_date: 10,
  due_date: 10, final_due_date: 10, contract_date: 10, start_date: 10,
  service_date: 10, deposit_due: 10, days_before: 4, amount: 20, total: 20,
  deposit_value: 20, method: 30, reason: 500, signer_name: 150,
  installments: 16000,
};
export function validContractForm(form: FormData): boolean {
  const names = new Set<string>();
  for (const [name, value] of form) {
    if (name.startsWith("$ACTION_") || name === "image") continue;
    if (names.has(name) || typeof value !== "string" || value.trim().length > (limits[name] ?? 4000)) return false;
    names.add(name);
  }
  return true;
}
