import Link from "next/link";
import s from "./growth.module.css";

export function PublicBreadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return <nav aria-label="Caminho de navegação" className={s.breadcrumbs}>{items.map((item, index) => <span key={index}>
    {index > 0 && <span aria-hidden="true"> / </span>}
    {item.href ? <Link href={item.href}>{item.name}</Link> : <span aria-current="page">{item.name}</span>}
  </span>)}</nav>;
}
