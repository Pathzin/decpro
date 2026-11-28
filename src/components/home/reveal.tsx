"use client";
import { useEffect } from "react";

/* Cards fade and rise into place as they scroll into view. Every direct child
   of a [data-reveal-group] container inside [data-reveal-root] takes part,
   staggered by its position. Content is fully visible without JavaScript and
   for visitors who prefer reduced motion: the hidden state only applies once
   this effect marks the root as ready. After its transition each card is
   released (data-reveal-done) so its own hover transforms work again. */
export function RevealOnScroll() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-reveal-root]");
    if (!root || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal-group] > *"));
    for (const item of items) {
      const index = item.parentElement ? Array.prototype.indexOf.call(item.parentElement.children, item) : 0;
      item.style.setProperty("--reveal-delay", `${Math.min(index, 7) * 80}ms`);
    }
    const timers = new Set<number>();
    const release = (item: HTMLElement) => { item.dataset.revealDone = ""; };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const item = entry.target as HTMLElement;
        observer.unobserve(item);
        item.dataset.revealed = "";
        item.addEventListener("transitionend", () => release(item), { once: true });
        timers.add(window.setTimeout(() => release(item), 1600));
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    root.dataset.revealReady = "";
    items.forEach(item => observer.observe(item));
    return () => {
      observer.disconnect();
      timers.forEach(timer => window.clearTimeout(timer));
      delete root.dataset.revealReady;
      items.forEach(item => { delete item.dataset.revealed; delete item.dataset.revealDone; });
    };
  }, []);
  return null;
}
