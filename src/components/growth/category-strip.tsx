import Link from "next/link";
import { Icon } from "@/components/icon";
import { CategoryFilter, CategoryThumb, type CategoryLink } from "./category-filter";
import s from "./growth.module.css";

export type { CategoryLink };

/** Horizontal category links (one tap to a filtered list) plus a "Ver todas" sheet.
 *  The sheet uses the native popover attribute, so it opens without JavaScript. */
export function CategoryStrip({ items, label }: { items: CategoryLink[]; label: string }) {
  // The selected category comes first and "Ver todas" second, so both are visible without scrolling.
  const ordered = [...items.filter(item => item.current), ...items.filter(item => !item.current)];
  const link = (item: CategoryLink) => <li key={item.key}><Link href={item.href} prefetch={false} aria-current={item.current ? "page" : undefined} className={s.stripItem}><CategoryThumb item={item}/>{item.label}</Link></li>;
  return <nav className={s.strip} aria-label={label}>
    <ul className={s.stripList}>
      {ordered.slice(0, 1).map(link)}
      <li><button type="button" popoverTarget="todas-categorias" className={s.stripItem}><span className={s.stripThumb} aria-hidden="true"><Icon name="dashboard"/></span>Ver todas</button></li>
      {ordered.slice(1).map(link)}
    </ul>
    <div id="todas-categorias" popover="auto" role="dialog" aria-labelledby="todas-categorias-titulo" className={s.sheet}>
      <div className={s.sheetHead}><h2 id="todas-categorias-titulo">Todas as categorias</h2><button type="button" popoverTarget="todas-categorias" popoverTargetAction="hide">Fechar</button></div>
      <CategoryFilter items={items.filter(item => item.key !== "todas")}/>
    </div>
  </nav>;
}
