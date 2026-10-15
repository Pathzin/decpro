"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Brand } from "@/components/brand";

export function ProviderPhoto({ src, name }: { src?: string | null; name: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return <div className="provider-photo">
    {src && src !== failedSrc ? <img src={src} alt={`Portfólio de ${name}`} loading="lazy" decoding="async" width={600} height={400} ref={image => {
      // A cached failure can finish before React attaches onError at hydration.
      if (image?.complete && image.naturalWidth === 0) setFailedSrc(src);
    }} onError={() => setFailedSrc(src)}/> : <div className="provider-photo-placeholder"><Brand size="compact"/><span>Histórias que merecem cuidado</span></div>}
  </div>;
}
