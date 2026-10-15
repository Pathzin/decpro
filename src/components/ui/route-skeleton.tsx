type Kind = "list" | "dashboard" | "marketplace" | "profile" | "conversation" | "planning" | "form";
export function RouteSkeleton({kind="list",label="Carregando esta página…",route=false}: {kind?:Kind;label?:string;route?:boolean}) {
  return <section className={`route-skeleton route-skeleton-${kind}`} role="status" aria-live="polite" aria-busy="true" data-route-loading={route||undefined}>
    <span className="sr-only">{label}</span><div className="skeleton-heading" aria-hidden="true"><span className="skeleton-bar skeleton-title"/><span className="skeleton-bar skeleton-subtitle"/></div>
    <div className="skeleton-content" aria-hidden="true">{Array.from({length:kind==="profile"?1:kind==="marketplace"?4:kind==="dashboard"?3:kind==="form"?6:4},(_,i)=><div className="skeleton-block" key={i}>
      {kind==="marketplace"&&<span className="skeleton-bar skeleton-photo"/>}{kind==="profile"&&<span className="skeleton-bar skeleton-avatar"/>}<span className="skeleton-bar"/><span className="skeleton-bar skeleton-short"/>{["dashboard","profile","planning"].includes(kind)&&<span className="skeleton-bar skeleton-short"/>}
    </div>)}</div>
  </section>;
}
