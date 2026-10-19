import {normalizePhone as nationalPhone,validDocument,formatField} from "@/lib/registration-fields";
const decimalFormatter=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2});
export const formatCurrency=(value:number|string)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value));
export const formatDecimal=(value:number|string)=>decimalFormatter.format(Number(value));
export const formatQuantity=(value:number|string)=>new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0}).format(Number(value));
export const formatPercent=(value:number)=>`${formatDecimal(value)}%`;
export function normalizePhone(value:string){if(!value.trim())return "";const d=nationalPhone(value);if(!d)throw Error("Informe telefone com DDD válido e somente números.");return "+55"+d;}
export function formatPhone(value:string){if(!value)return "";const national=nationalPhone(value);if(!national)return value;return `(${national.slice(0,2)}) ${national.slice(2,-4)}-${national.slice(-4)}`;}
export function formatDocument(value:string){return formatField(value,"document");}
export function validateDocument(value:string){if(!value.trim())return "";if(!validDocument(value))throw Error("Documento inválido.");return value.replace(/\D/g,"");}
export function formatCEP(value:string){return formatField(value,"cep");}
export function parseDecimal(value:string){const v=value.trim().replace(/^R\$\s*/,"");if(!/^-?(?:\d{1,3}(?:\.\d{3})*|\d+)(?:,\d{1,2})?$/.test(v))throw Error("Informe um número válido.");return Number(v.replace(/\./g,"").replace(",","."));}
