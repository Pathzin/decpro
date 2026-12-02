import test from "node:test";
import assert from "node:assert/strict";
import { categoryLoader } from "../scripts/category-preview.mjs";

const { organizationInput } = categoryLoader()("src/lib/organization-input.ts");
const base = { name: "Ateliê Teste", document_number: "529.982.247-25", phone: "(18) 99999-9999" };
const form = fields => { const data = new FormData(); for (const [key, value] of Object.entries({ ...base, ...fields })) data.set(key, value); return data; };
const address = { address_zip: "19800-000", address_street: "Rua das Flores", address_number: "120", address_complement: "Sala 2", address_district: "Centro", address_city: "Assis", address_state: "sp" };

test("structured office address is validated and joined into office_address", () => {
  assert.equal(organizationInput(form(address)).values.p_office_address, "Rua das Flores, 120 - Sala 2 - Centro, Assis - SP, CEP 19800-000");
  assert.equal(organizationInput(form({ ...address, address_complement: "" })).values.p_office_address, "Rua das Flores, 120 - Centro, Assis - SP, CEP 19800-000");
  assert.equal(organizationInput(form({ ...address, address_number: "", address_no_number: "on" })).values.p_office_address, "Rua das Flores, s/n - Sala 2 - Centro, Assis - SP, CEP 19800-000");
  for (const [field, value] of [["address_zip", "1980"], ["address_street", ""], ["address_number", ""], ["address_district", ""], ["address_city", ""], ["address_state", "XX"]]) {
    assert.ok(organizationInput(form({ ...address, [field]: value })).error, field);
  }
});

test("forms that still send a single office_address keep working", () => {
  assert.equal(organizationInput(form({ office_address: "Rua A, 1 - Centro, Assis - SP" })).values.p_office_address, "Rua A, 1 - Centro, Assis - SP");
});
