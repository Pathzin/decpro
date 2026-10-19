"use client";
import { useRef, type InputHTMLAttributes } from "react";
import { formatField, validDocument, normalizePhone, type Mask } from "@/lib/registration-fields";
export function RegistrationInput({mask, defaultValue, onChange, ...props}: InputHTMLAttributes<HTMLInputElement> & {mask: Mask}) {
  const ref = useRef<HTMLInputElement>(null);
  return <input {...props} ref={ref} defaultValue={props.value===undefined?formatField(String(defaultValue ?? ""),mask):undefined} inputMode={mask === "uf" ? "text" : mask === "phone" ? "tel" : mask === "money" ? "decimal" : "numeric"} onChange={event => {
    const input = event.currentTarget, caret = input.selectionStart ?? input.value.length;
    const before = input.value.slice(0,caret).replace(mask === "uf" ? /[^a-z]/gi : /\D/g,"").length;
    const after = input.value.slice(caret).replace(/\D/g,"").length;
    input.value = formatField(input.value,mask);
    let position = 0, count = 0;
    while (position < input.value.length && count < before) { if ((mask === "uf" ? /[a-z]/i : /\d/).test(input.value[position])) count++; position++; }
    // Currency adds leading zeroes. Preserve digits to the right of the caret,
    // so typing 1,2,3 yields 0,01 → 0,12 → 1,23 rather than inserting at the 0.
    if (mask === "money") { position=input.value.length;count=0;while(position>0&&count<after){position--;if(/\d/.test(input.value[position]))count++;} }
    input.setSelectionRange(position,position);
    input.setCustomValidity(mask === "document" && input.value && !validDocument(input.value) ? "Informe um CPF ou CNPJ válido." : mask === "phone" && input.value && !normalizePhone(input.value) ? "Informe um telefone válido com DDD." : "");
    onChange?.(event);
  }}/>;
}
