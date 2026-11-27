"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import s from "./hero-slideshow.module.css";

// Weddings, birthdays and parties alternate so every kind of celebration is
// represented. Photos under /events are free-licensed (Unsplash License).
export const heroSlides = [
  { src: "/images/landing/hero-bride.webp", alt: "Noiva com buquê durante uma recepção de casamento", label: "Casamento", position: "50% 63%" },
  { src: "/images/landing/events/kids-candles.webp", alt: "Crianças apagando as velas de um bolo de aniversário", label: "Festa infantil", position: "50% 62%" },
  { src: "/images/landing/events/reception-toast.webp", alt: "Convidados brindando em uma recepção iluminada", label: "Confraternização", position: "50% 45%" },
  { src: "/images/landing/events/sparkler-cake.webp", alt: "Bolo de aniversário com velas faísca", label: "Aniversário", position: "50% 55%" },
  { src: "/images/landing/lighting.webp", alt: "Recepção de casamento à noite sob cordões de luz", label: "Casamento", position: "50% 50%" },
  { src: "/images/landing/events/champagne-toast.webp", alt: "Amigos brindando com champanhe em uma festa", label: "Festa", position: "50% 55%" },
  { src: "/images/landing/events/toddler-cake.webp", alt: "Criança soprando as velas do bolo de aniversário", label: "Festa infantil", position: "50% 40%" },
  { src: "/images/landing/garden-ceremony.webp", alt: "Cerimônia de casamento montada em um jardim", label: "Casamento", position: "50% 55%" },
  { src: "/images/landing/events/night-party.webp", alt: "Convidados celebrando em uma festa à noite com confetes", label: "Festa", position: "50% 40%" },
  { src: "/images/landing/events/birthday-table.webp", alt: "Mesa de aniversário decorada com flores brancas e balões", label: "Aniversário", position: "50% 55%" },
] as const;

const INTERVAL = 5500;

export function HeroSlideshow({ className }: { className?: string }) {
  const [current, setCurrent] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  // Only rotate onto photos that have finished loading, so the hero never
  // flashes an empty frame on slow connections. Checked on the element itself
  // (not onLoad), which also covers images that loaded before hydration.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const isLoaded = (index: number) => { const img = root.current?.querySelectorAll("img")[index]; return !!img && img.complete && img.naturalWidth > 0; };
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    if (root.current) observer.observe(root.current);
    const timer = window.setInterval(() => { if (visible && !document.hidden) setCurrent(value => { for (let step = 1; step < heroSlides.length; step++) { const next = (value + step) % heroSlides.length; if (isLoaded(next)) return next; } return value; }); }, INTERVAL);
    return () => { window.clearInterval(timer); observer.disconnect(); };
  }, []);
  return <div ref={root} className={`${className ?? ""} ${s.slideshow}`}>
    {heroSlides.map((slide, index) => <Image key={slide.src} className={s.slide} data-active={index === current || undefined} src={slide.src} alt={index === current ? slide.alt : ""} aria-hidden={index !== current || undefined} fill preload={index === 0} loading={index === 0 ? undefined : "eager"} fetchPriority={index === 0 ? "high" : "low"} sizes="(max-width: 700px) 100vw, 62vw" style={{ objectPosition: slide.position }}/>)}
    <span className={s.label} aria-hidden="true"><span key={current}>{heroSlides[current].label}</span></span>
  </div>;
}
