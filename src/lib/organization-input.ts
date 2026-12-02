import { digits, phoneE164 as normalizePhone, validDocument } from "@/lib/registration-fields";
import { brazilianStates } from "@/lib/marketplace/profile-options";

/** Joins the structured address fields into the single office_address column.
 *  Forms that still send one `office_address` field keep working. */
function officeAddress(data: FormData): string | { error: string } {
  const field = (name: string) => String(data.get(name) || "").trim().replace(/\s+/g, " ");
  if (!data.has("address_zip")) return String(data.get("office_address") || "").trim();
  const zip = digits(field("address_zip")), street = field("address_street"), number = data.get("address_no_number") ? "s/n" : field("address_number"), complement = field("address_complement");
  const district = field("address_district"), city = field("address_city"), state = field("address_state").toUpperCase();
  if (zip.length !== 8) return { error: "Informe um CEP válido com 8 números." };
  if (street.length < 3 || street.length > 150) return { error: "Informe a rua ou avenida do escritório." };
  if (!number || number.length > 10) return { error: "Informe o número do endereço (ou s/n)." };
  if (complement.length > 80) return { error: "O complemento pode ter até 80 caracteres." };
  if (district.length < 2 || district.length > 80) return { error: "Informe o bairro do escritório." };
  if (city.length < 2 || city.length > 100) return { error: "Informe a cidade do escritório." };
  if (!brazilianStates.includes(state)) return { error: "Selecione a UF do escritório." };
  return `${street}, ${number}${complement ? ` - ${complement}` : ""} - ${district}, ${city} - ${state}, CEP ${zip.slice(0, 5)}-${zip.slice(5)}`;
}

export function organizationInput(data: FormData) {
  const p_name = String(data.get("name") || "").trim();
  const p_document_number = String(data.get("document_number") || "").trim();
  const p_phone = String(data.get("phone") || "").trim();
  const address = officeAddress(data);
  if (typeof address !== "string") return { error: address.error };
  const p_office_address = address;
  const document = digits(p_document_number);
  if (p_name.length < 2 || p_name.length > 150) return { error: "Informe um nome de empresa entre 2 e 150 caracteres." };
  if (p_document_number.length > 20 || !validDocument(p_document_number)) return { error: "Informe o CPF ou CNPJ da empresa." };
  if (p_phone.length > 30 || !normalizePhone(p_phone)) return { error: "Informe um telefone válido, incluindo o DDD." };
  if (p_office_address.length < 5 || p_office_address.length > 500) return { error: "Informe o endereço completo do escritório." };
  return { values: { p_name, p_document_number: document, p_phone: normalizePhone(p_phone)!, p_office_address } };
}
