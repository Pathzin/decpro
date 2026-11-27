"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import s from "./home.module.css";

/* Hero photographs: gentle crossfade inside the framed image. Only rotates
   onto slides that have loaded; pauses off-screen and on reduced motion. */
export type HeroSlide = { src: string; caption: string; position?: string };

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
  return <div ref={root} className={s.heroMedia}>
    {slides.map((slide, index) => <Image key={slide.src} src={slide.src} alt="" fill sizes="(max-width: 900px) 100vw, 50vw" preload={index === 0} loading={index === 0 ? undefined : "eager"} fetchPriority={index === 0 ? "high" : "low"} className={s.heroSlide} data-active={index === current || undefined} style={{ objectPosition: slide.position || "50% 50%" }}/>)}
    <span className={s.heroCaption} aria-hidden="true">{slides[current].caption}</span>
  </div>;
}

/* Ecosystem: accessible tabs (arrow keys move), each with an illustrative
   preview of a feature that exists in the product. */
export type EcosystemTab = { id: string; title: string; text: string; href: string; cta: string; preview: ReactNode };

export function Ecosystem({ tabs }: { tabs: EcosystemTab[] }) {
  const [active, setActive] = useState(0), list = useRef<HTMLDivElement>(null);
  const select = (index: number, focus = false) => {
    const next = (index + tabs.length) % tabs.length; setActive(next);
    if (focus) list.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };
  return <div className={s.eco}>
    <div ref={list} className={s.ecoTabs} role="tablist" aria-label="Recursos do DecPro" onKeyDown={event => {
      if (["ArrowDown", "ArrowRight"].includes(event.key)) { event.preventDefault(); select(active + 1, true); }
      if (["ArrowUp", "ArrowLeft"].includes(event.key)) { event.preventDefault(); select(active - 1, true); }
    }}>
      {tabs.map((tab, index) => <button key={tab.id} id={`tab-${tab.id}`} type="button" role="tab" aria-selected={index === active} aria-controls={`panel-${tab.id}`} tabIndex={index === active ? 0 : -1} className={s.ecoTab} onClick={() => select(index)}>
        <span className={s.ecoTabTitle}>{tab.title}</span>
        <span className={s.ecoTabBody}>{tab.text}</span>
      </button>)}
    </div>
    {tabs.map((tab, index) => <div key={tab.id} id={`panel-${tab.id}`} role="tabpanel" aria-labelledby={`tab-${tab.id}`} hidden={index !== active} className={s.ecoPanel}>
      <div className={s.ecoScreen}>{tab.preview}</div>
      <div className={s.ecoPanelFoot}><span>Prévia ilustrativa · dados de exemplo</span><a href={tab.href} className={s.link}>{tab.cta}<span data-arrow="" aria-hidden="true">→</span></a></div>
    </div>)}
  </div>;
}
