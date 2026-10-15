import Link from "next/link";
import type { ReactNode } from "react";

// Rendering safety net; callers also bound the data before crossing to clients.
export function ProviderPreviewSection<T extends { id: string }>({ providers, renderCard, title, moreLabel = "Ver mais profissionais →", moreHref, moreAction, empty, variant = "default" }: {
  providers: readonly T[];
  renderCard: (provider: T) => ReactNode;
  title?: string;
  moreLabel?: string;
  moreHref?: string;
  moreAction?: () => void;
  empty?: ReactNode;
  variant?: "default" | "compact";
}) {
  return <section className={`provider-preview${variant === "compact" ? " provider-preview-compact" : ""}`} aria-label={title || "Profissionais recomendados"}>
    {title && <h2>{title}</h2>}
    {providers.length ? <div className="provider-preview-grid">{providers.slice(0, 2).map(provider => <div className="provider-preview-item" key={provider.id}>{renderCard(provider)}</div>)}</div> : empty || <p className="provider-preview-empty" role="status">Ainda não encontramos profissionais para estes filtros. Experimente outra região ou categoria.</p>}
    <div className="provider-preview-more">{moreHref ? <Link className="outline-button" href={moreHref}>{moreLabel}</Link> : moreAction ? <button type="button" className="outline-button" onClick={moreAction}>{moreLabel}</button> : null}</div>
  </section>;
}
