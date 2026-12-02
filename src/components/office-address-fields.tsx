"use client";
import { useRef, useState } from "react";
import { RegistrationInput } from "@/components/registration-input";
import { brazilianStates } from "@/lib/marketplace/profile-options";
import s from "./organization-fields.module.css";

/** Office address: the CEP fills street, district, city and UF; the person adds the number (or ticks "Sem número"). */
export function OfficeAddressFields() {
  const form = useRef<HTMLFieldSetElement>(null), last = useRef("");
  const [status, setStatus] = useState<"" | "loading" | "found" | "missing" | "error">(""), [noNumber, setNoNumber] = useState(false);
  async function lookup(value: string) {
    const cep = value.replace(/\D/g, "");
    if (cep.length !== 8 || cep === last.current) return;
    last.current = cep; setStatus("loading");
    try {
      const response = await fetch(`/api/cep?cep=${cep}`);
      if (response.status === 404) { setStatus("missing"); return; }
      const data = response.ok ? await response.json() as { street: string; district: string; city: string; state: string } | null : null;
      if (!data) { setStatus("error"); return; }
      const set = (name: string, next: string) => { const field = form.current?.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`); if (field && next) field.value = next; };
      set("address_street", data.street); set("address_district", data.district); set("address_city", data.city); set("address_state", data.state);
      setStatus("found");
      if (!noNumber) form.current?.querySelector<HTMLInputElement>('[name="address_number"]')?.focus();
    } catch { setStatus("error"); }
  }
  const message = { loading: "Buscando endereço…", found: "Endereço encontrado. Confira e informe o número.", missing: "Não encontramos esse CEP. Preencha o endereço abaixo.", error: "Não foi possível buscar o CEP agora. Preencha o endereço abaixo.", "": "Digite o CEP para preencher o endereço automaticamente." }[status];
  return <fieldset ref={form} className={s.address}>
    <legend>Endereço do escritório</legend>
    <div className={s.grid}>
    <label className={s.zip}>CEP<RegistrationInput mask="cep" name="address_zip" autoComplete="postal-code" placeholder="00000-000" required pattern="\d{5}-?\d{3}" maxLength={9} aria-describedby="cep-status" onChange={event => lookup(event.currentTarget.value)} /></label>
    <p id="cep-status" className={s.cepStatus} role="status" data-tone={status || undefined}>{message}</p>
    <label className={s.street}>Rua ou avenida<input name="address_street" autoComplete="address-line1" placeholder="Rua das Flores" required minLength={3} maxLength={150} /></label>
    <label className={s.number}>Número<input name="address_number" placeholder={noNumber ? "Sem número" : "123"} required={!noNumber} disabled={noNumber} maxLength={10} /></label>
    <label className={s.noNumber}><input type="checkbox" name="address_no_number" checked={noNumber} onChange={event => setNoNumber(event.currentTarget.checked)} />Sem número</label>
    <label className={s.complement}>Complemento (opcional)<input name="address_complement" autoComplete="address-line2" placeholder="Sala, andar, bloco" maxLength={80} /></label>
    <label className={s.district}>Bairro<input name="address_district" placeholder="Centro" required minLength={2} maxLength={80} /></label>
    <label className={s.city}>Cidade<input name="address_city" autoComplete="address-level2" placeholder="Sua cidade" required minLength={2} maxLength={100} /></label>
    <label className={s.state}>UF<select name="address_state" autoComplete="address-level1" required defaultValue=""><option value="" disabled>UF</option>{brazilianStates.map(uf => <option key={uf}>{uf}</option>)}</select></label>
    </div>
  </fieldset>;
}
