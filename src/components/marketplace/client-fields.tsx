import { RegistrationInput } from "@/components/registration-input";

type ClientProfile = { phone?: string; city?: string; state?: string; budget?: number | null; event_date?: string | null; event_type?: string | null; guests?: number | null };

/* Event details for a client account, grouped as one form section with
   short fields paired side by side. Same field names as before. */
export function ClientFields({ profile }: { profile?: ClientProfile }) {
  return <fieldset className="signup-section">
    <legend>Seu evento</legend>
    <label>Telefone<RegistrationInput mask="phone" name="phone" type="tel" required maxLength={30} defaultValue={profile?.phone} placeholder="(11) 99999-9999" autoComplete="tel"/></label>
    <label><span>Orçamento total (R$) <small className="optional">opcional</small></span><RegistrationInput mask="money" name="budget" defaultValue={profile?.budget?.toFixed(2)} placeholder="Ex.: 25.000,00"/></label>
    <label>Cidade do evento<input name="city" required maxLength={100} defaultValue={profile?.city} placeholder="Ex.: Assis" autoComplete="address-level2"/></label>
    <label>UF<RegistrationInput mask="uf" name="state" required pattern="[A-Za-z]{2}" maxLength={2} defaultValue={profile?.state} placeholder="SP" autoComplete="address-level1"/></label>
    <label><span>Data do evento <small className="optional">opcional</small></span><input name="event_date" type="date" defaultValue={profile?.event_date || ""}/></label>
    <label><span>Tipo de evento <small className="optional">opcional</small></span><input name="event_type" maxLength={100} defaultValue={profile?.event_type || ""} placeholder="Casamento, aniversário…"/></label>
    <label className="span-2"><span>Convidados estimados <small className="optional">opcional</small></span><input name="guests" type="number" min="0" max="1000000" defaultValue={profile?.guests ?? ""} placeholder="Ex.: 150"/></label>
  </fieldset>;
}
