"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icon";
import s from "./growth.module.css";

export type CategoryLink = { key: string; label: string; href: string; image: string | null; icon: IconName; current?: boolean };

export function CategoryThumb({ item }: { item: CategoryLink }) {
  return <span className={s.stripThumb} aria-hidden="true">{item.image ? <Image src={item.image} alt="" width={44} height={44} sizes="44px"/> : <Icon name={item.icon}/>}</span>;
}

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Grid of every category with a type-to-filter field; links work before hydration. */
export function CategoryFilter({ items }: { items: CategoryLink[] }) {
  const [query, setQuery] = useState("");
  // Alphabetical, so a known name is easy to find without typing.
  const shown = [...items].sort((a, b) => a.label.localeCompare(b.label, "pt-BR")).filter(item => plain(item.label).includes(plain(query)));
  return <>
    <label className={s.sheetSearch}>Buscar categoria<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Ex.: bartender" autoComplete="off" maxLength={40}/></label>
    <ul className={s.sheetGrid}>{shown.map(item => <li key={item.key}><Link href={item.href} prefetch={false} aria-current={item.current ? "page" : undefined} className={s.sheetItem}><CategoryThumb item={item}/>{item.label}</Link></li>)}</ul>
    {!shown.length && <p className={s.sheetEmpty} role="status">Nenhuma categoria encontrada para “{query}”.</p>}
  </>;
}
