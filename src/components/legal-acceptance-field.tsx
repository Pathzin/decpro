import Link from "next/link";

/** Required, unchecked-by-default acceptance of the Terms and acknowledgment of the Privacy Policy. */
export function LegalAcceptanceField() {
  return <label className="legal-accept">
    <input type="checkbox" name="legal_accept" required/>
    <span>Tenho 18 anos ou mais, li e aceito os <Link href="/termos" target="_blank">Termos de uso</Link> e estou ciente da <Link href="/privacidade" target="_blank">Política de Privacidade</Link>.</span>
  </label>;
}
