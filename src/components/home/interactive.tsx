"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import s from "./home.module.css";

/* Hero photographs: gentle crossfade inside the framed image and a card linking
   to the slide's specialty. Only rotates onto loaded slides; pauses off-screen
   and on reduced motion. */
export type HeroSlide = { src: string; caption: string; position?: string; label: string; href: string };

export function HeroSlides({ slides, interval = 6000 }: { slides: HeroSlide[]; interval?: number }) {
  const [current, setCurrent] = useState(0), root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    if (root.current) observer.observe(root.current);
    const ready = (index: number) => { const img = root.current?.querySelectorAll("img")[index]; return !!img && img.complete && img.naturalWidth > 0; };
    const timer = window.setInterval(() => {
      if (!visible || document.hidden) return;
      setCurrent(value => { for (let step = 1; step < slides.length; step++) { const next = (value + step) % slides.length; if (ready(next)) return next; } return value; });
    }, interval);
    return () => { window.clearInterval(timer); observer.disconnect(); };
  }, [slides.length, interval]);
  const slide = slides[current];
  return <div ref={root} className={s.heroMedia}>
    {slides.map((item, index) => <Image key={item.src} src={item.src} alt="" fill sizes="(max-width: 900px) 100vw, 50vw" preload={index === 0} loading={index === 0 ? undefined : "eager"} fetchPriority={index === 0 ? "high" : "low"} className={s.heroSlide} data-active={index === current || undefined} style={{ objectPosition: item.position || "50% 50%" }}/>)}
    <Link key={slide.href} href={slide.href} prefetch={false} className={s.heroCard}>
      <span className={s.heroCardLabel}>{slide.label}</span>
      <span className={s.heroCardCaption}>{slide.caption}</span>
      <span className={s.heroCardGo}>Ver profissionais<span aria-hidden="true">→</span></span>
    </Link>
  </div>;
}

/* Ecosystem: an audience switch (client / professionals), then accessible
   tabs (arrow keys move), each with an illustrative preview of a feature that
   exists in the product, framed as an app window. */
export type EcosystemTab = { id: string; title: string; text: string; href: string; cta: string; preview: ReactNode };
export type EcosystemGroup = { id: string; label: string; intro: string; tabs: EcosystemTab[] };

export function Ecosystem({ groups }: { groups: EcosystemGroup[] }) {
  const [group, setGroup] = useState(0), [active, setActive] = useState(0), list = useRef<HTMLDivElement>(null);
  const tabs = groups[group].tabs, key = (tab: EcosystemTab) => `${groups[group].id}-${tab.id}`;
  const select = (index: number, focus = false) => {
    const next = (index + tabs.length) % tabs.length; setActive(next);
    if (focus) list.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };
  return <div className={s.eco}>
    <div className={s.ecoSwitch} role="group" aria-label="Recursos para">
      {groups.map((item, index) => <button key={item.id} type="button" aria-pressed={index === group} onClick={() => { setGroup(index); setActive(0); }}>{item.label}</button>)}
    </div>
    <div className={s.ecoBody}>
      <div className={s.ecoSide}>
        <p className={s.ecoIntro}>{groups[group].intro}</p>
        <div ref={list} className={s.ecoTabs} role="tablist" aria-label={`Recursos ${groups[group].label.toLowerCase()}`} onKeyDown={event => {
          if (["ArrowDown", "ArrowRight"].includes(event.key)) { event.preventDefault(); select(active + 1, true); }
          if (["ArrowUp", "ArrowLeft"].includes(event.key)) { event.preventDefault(); select(active - 1, true); }
        }}>
          {tabs.map((tab, index) => <button key={key(tab)} id={`tab-${key(tab)}`} type="button" role="tab" aria-selected={index === active} aria-controls={`panel-${key(tab)}`} tabIndex={index === active ? 0 : -1} className={s.ecoTab} onClick={() => select(index)}>
            <span className={s.ecoTabNum} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <span className={s.ecoTabTitle}>{tab.title}</span>
            <span className={s.ecoTabBody}>{tab.text}</span>
          </button>)}
        </div>
      </div>
      {tabs.map((tab, index) => <div key={key(tab)} id={`panel-${key(tab)}`} role="tabpanel" aria-labelledby={`tab-${key(tab)}`} hidden={index !== active} className={s.ecoPanel}>
        <div className={s.ecoScreen}>
          <div className={s.ecoWindow} aria-hidden="true"><i/><i/><i/><span>Romam · {tab.title}</span></div>
          {tab.preview}
        </div>
        <div className={s.ecoPanelFoot}><span>Prévia ilustrativa · dados de exemplo</span><a href={tab.href} className={s.button}>{tab.cta}<span data-arrow="" aria-hidden="true">→</span></a></div>
      </div>)}
    </div>
  </div>;
}
