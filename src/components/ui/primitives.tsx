import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
export function Button({ variant = "primary", className = "", ...props }: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "danger" }) { return <button className={`ui-button ui-button-${variant} ${className}`} {...props} />; }
export function Input(props: ComponentProps<"input">) { return <input {...props} />; }
export function Select(props: ComponentProps<"select">) { return <select {...props} />; }
export function Textarea(props: ComponentProps<"textarea">) { return <textarea {...props} />; }
export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) { return <span className={`status-badge ${className}`}>{children}</span>; }
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) { return <section className={`ui-card ${className}`}>{children}</section>; }
export function PageHeader({ title, description, eyebrow = "SEU ESPAÇO DE TRABALHO" }: { title: string; description: string; eyebrow?: string }) { return <header className="welcome ui-header"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></header>; }
export function SectionHeader({ title, children }: { title: string; children?: ReactNode }) { return <div className="section-heading ui-section-header"><h2>{title}</h2>{children}</div>; }
export function EmptyState({ title, description, children, photography = true }: { title: string; description: string; children?: ReactNode; photography?: boolean }) { return <div className={`operational-empty${photography ? " empty-with-photo" : ""}`}>{photography && <div className="empty-photo" aria-hidden="true" />}<div><p>{title}</p><span>{description}</span>{children}</div></div>; }
export function Search(props: ComponentProps<"input">) { return <label className="search-control"><span>Pesquisar</span><Input name="q" {...props} /></label>; }
export function Filter({ children }: { children: ReactNode }) { return <div className="filter-control">{children}</div>; }
export function Skeleton({ width = "100%" }: { width?: string }) { return <div className="ui-skeleton" style={{ width }} aria-hidden="true" />; }
export function Feedback({ message, error = false }: { message: string; error?: boolean }) {
  // "/entrar" inside a message becomes a real link to the login page.
  const parts = message.split("/entrar");
  return <p className={error ? "form-error" : "form-success"} role={error ? "alert" : "status"}>{parts.map((part, index) => <span key={index}>{part}{index < parts.length - 1 && <Link href="/entrar" style={{ textDecoration: "underline", fontWeight: 600 }}>Entrar</Link>}</span>)}</p>;
}
