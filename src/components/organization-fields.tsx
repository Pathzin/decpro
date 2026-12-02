import { RegistrationInput } from "@/components/registration-input";
import { CompanyNameInput } from "@/components/company-name-input";
import { OfficeAddressFields } from "@/components/office-address-fields";

export function OrganizationFields() {
  return <>
    <label>Nome da empresa<CompanyNameInput name="name" autoComplete="organization" placeholder="Nome da sua empresa" required minLength={2} maxLength={150} /></label>
    <label>CPF ou CNPJ<RegistrationInput mask="document" name="document_number" autoComplete="off" placeholder="CPF ou CNPJ" required minLength={11} maxLength={20} /></label>
    <label>Telefone<RegistrationInput mask="phone" name="phone" type="tel" autoComplete="tel" placeholder="(11) 99999-9999" required maxLength={30} /></label>
    <OfficeAddressFields />
  </>;
}
