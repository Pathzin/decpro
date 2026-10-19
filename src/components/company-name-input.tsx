"use client";
import { useEffect, useId, useState, useRef, type ComponentProps } from "react";
import { duplicateCompanyMessage } from "@/lib/company-name";
export function CompanyNameInput({ organizationId, providerId, onChange, onBlur, ...props }: ComponentProps<"input"> & { organizationId?: string | null; providerId?: string | null }) {
  const [available, setAvailable] = useState<boolean | null>(null), [checking, setChecking] = useState(false);
  const request = useRef<AbortController | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null), id = useId();
  useEffect(() => () => { request.current?.abort(); if (timer.current) clearTimeout(timer.current); }, []);
  function check(input: HTMLInputElement) {
    if (timer.current) clearTimeout(timer.current); request.current?.abort(); setAvailable(null); input.setCustomValidity("");
    if (input.value.trim().length < 2) { setChecking(false); return; }
    const name = input.value;
    timer.current = setTimeout(async () => {
      const controller = new AbortController(); request.current = controller; setChecking(true);
      try {
        const response = await fetch(`/api/company-name?${new URLSearchParams({ name, ...(organizationId ? { organization: organizationId } : {}), ...(providerId ? { provider: providerId } : {}) })}`, { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!controller.signal.aborted && input.value === name) { setAvailable(typeof data.available === "boolean" ? data.available : null); input.setCustomValidity(data.available === false ? duplicateCompanyMessage : ""); }
      } catch { /* Database uniqueness still enforces submissions. */ }
      finally { if (!controller.signal.aborted) setChecking(false); }
    }, 450);
  }
  return <><input {...props} aria-describedby={id} aria-invalid={available === false || undefined} onChange={event => { onChange?.(event); check(event.currentTarget); }} onBlur={event => { onBlur?.(event); check(event.currentTarget); }}/><small id={id} role="status">{checking ? "Verificando nome…" : available === false ? duplicateCompanyMessage : ""}</small></>;
}
