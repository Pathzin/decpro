// Shared presentation and validation; Auth email always remains an Auth field.
export const personPattern = "[\\p{L}\\p{M} '’\\-]+";
export const digits = (value: string) => value.replace(/\D/g, "");
export const normalizeText = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ");
export const validPersonName = (value: string) => value.length >= 2 && value.length <= 150 && /^[\p{L}\p{M}]+(?:[ '’\-][\p{L}\p{M}]+)*$/u.test(value);
export const validCity = (value: string) => value.length >= 2 && value.length <= 100 && /^[\p{L}\p{M}][\p{L}\p{M} .’'\-]*$/u.test(value);
export function normalizePhone(value: string) {
  if (!/^[+\d()\-\s]*$/.test(value)) return null;
  let number = digits(value);
  if (number.startsWith("55") && number.length > 11) number = number.slice(2);
  return /^(?:[1-9][1-9])(?:[2-5]\d{7}|9\d{8})$/.test(number) ? number : null;
}
export function phoneE164(value:string){const national=normalizePhone(value);return national?`+55${national}`:null;}
export function validDocument(value: string) {
  if (!/^[\d./\-\s]+$/.test(value)) return false;
  const number = digits(value);
  if (!/^(?:\d{11}|\d{14})$/.test(number) || /^(\d)\1+$/.test(number)) return false;
  const calculate = (length: number) => {
    const weights = number.length === 11 ? Array.from({length}, (_, i) => length + 1 - i) : Array.from({length}, (_, i) => (length - i - 1) % 8 + 2);
    const remainder = weights.reduce((sum, weight, i) => sum + Number(number[i]) * weight, 0) % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return calculate(number.length - 2) === Number(number.at(-2)) && calculate(number.length - 1) === Number(number.at(-1));
}
export type Mask = "document" | "phone" | "cep" | "uf" | "money";
export function formatField(value: string, mask: Mask) {
  if (mask === "uf") return value.replace(/[^a-z]/gi, "").slice(0, 2).toUpperCase();
  let n = digits(value);
  if (mask === "money") return n ? (Number(n.slice(0, 14)) / 100).toLocaleString("pt-BR", {minimumFractionDigits: 2, maximumFractionDigits: 2}) : "";
  if (mask === "cep") return n.slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");
  if (mask === "phone") {
    if (n.startsWith("55") && n.length > 11) n = n.slice(2);
    n = n.slice(0, 11);
    return n.replace(/^(\d{2})(\d)/, "($1) $2").replace(n.length > 10 ? /(\d{5})(\d{1,4})$/ : /(\d{4})(\d{1,4})$/, "$1-$2");
  }
  n = n.slice(0, 14);
  const sizes = n.length <= 11 ? [3,3,3,2] : [2,3,3,4,2];
  const separators = n.length <= 11 ? [".",".","-"] : [".",".","/","-"];
  let offset = 0, result = "";
  sizes.forEach((size,index)=>{const part=n.slice(offset,offset+size);if(part)result+=(index?separators[index-1]:"")+part;offset+=size;});
  return result;
}
export function moneyValue(value: string) { return value.includes(",") ? Number(value.replace(/\./g, "").replace(",", ".")) : Number(value); }
