import { digits, phoneE164 as normalizePhone, validDocument } from "@/lib/registration-fields";
export function organizationInput(data: FormData) {
  const p_name = String(data.get("name") || "").trim();
  const p_document_number = String(data.get("document_number") || "").trim();
  const p_phone = String(data.get("phone") || "").trim();
  const p_office_address = String(data.get("office_address") || "").trim();
  const document = digits(p_document_number);
  if (p_name.length < 2 || p_name.length > 150) return { error: "Informe um nome de empresa entre 2 e 150 caracteres." };
  if (p_document_number.length > 20 || !validDocument(p_document_number)) return { error: "Informe o CPF ou CNPJ da empresa." };
  if (p_phone.length > 30 || !normalizePhone(p_phone)) return { error: "Informe um telefone válido, incluindo o DDD." };
  if (p_office_address.length < 5 || p_office_address.length > 500) return { error: "Informe o endereço completo do escritório." };
  return { values: { p_name, p_document_number: document, p_phone: normalizePhone(p_phone)!, p_office_address } };
}
