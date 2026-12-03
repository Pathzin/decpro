"use client";
/* eslint-disable @next/next/no-img-element -- same-origin /p/[slug]/imagem route serves pre-resized WebP with no-store so removed photos stop at once; the optimizer cache would keep them */
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import styles from "./growth.module.css";

export type ViewerPhoto = { full: string; thumb: string; caption?: string };
export const wrapIndex = (index: number, delta: number, total: number) => total ? (index + delta + total) % total : 0;
const SWIPE = 50;

// Feed with a native modal <dialog>: inert page (trapped focus), Esc closes, focus returns to the opened photo.
export function PortfolioViewer({ photos }: { photos: ViewerPhoto[] }) {
  const dialog = useRef<HTMLDialogElement>(null), closer = useRef<HTMLButtonElement>(null), opener = useRef<HTMLAnchorElement | null>(null);
  const start = useRef<number | null>(null), swiped = useRef(false), [index, setIndex] = useState(0), current = photos[index];
  const step = (delta: number) => setIndex(value => wrapIndex(value, delta, photos.length));
  function open(event: MouseEvent<HTMLAnchorElement>, at: number) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault(); opener.current = event.currentTarget; swiped.current = false; setIndex(at);
    dialog.current?.showModal(); closer.current?.focus();
  }
  function keys(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") { event.preventDefault(); step(event.key === "ArrowRight" ? 1 : -1); }
  }
  function up(event: PointerEvent<HTMLElement>) {
    if (start.current === null) return;
    const dx = event.clientX - start.current; start.current = null; swiped.current = Math.abs(dx) > 10;
    if (photos.length > 1 && Math.abs(dx) >= SWIPE) step(dx < 0 ? 1 : -1);
  }
  function dismiss(event: MouseEvent<HTMLElement>) {
    if (swiped.current) { swiped.current = false; return; }
    if ((event.target as HTMLElement).dataset.dismiss !== undefined) dialog.current?.close();
  }
  return <>
    <ul className={styles.feed}>{photos.map((photo, i) => <li key={photo.full}><figure>
      <a href={photo.full} onClick={event => open(event, i)} aria-haspopup="dialog" aria-label={`Ampliar: ${photo.caption || "foto do portfólio"}`}>
        <img src={photo.thumb} srcSet={photo.full === photo.thumb ? undefined : `${photo.thumb} 640w, ${photo.full} 1600w`} sizes="(min-width: 1100px) 400px, (min-width: 700px) 50vw, 100vw" alt={photo.caption || "Portfólio do profissional"} loading={i < 2 ? "eager" : "lazy"} decoding="async"/>
      </a>
      {photo.caption && <figcaption>{photo.caption}</figcaption>}
    </figure></li>)}</ul>
    <dialog ref={dialog} className={styles.viewer} aria-label="Foto ampliada do portfólio" data-dismiss onKeyDown={keys} onClick={dismiss} onClose={() => opener.current?.focus()}>
      {current && <>
        <div className={styles.viewerBar}>
          <p aria-live="polite">{photos.length > 1 ? `Foto ${index + 1} de ${photos.length}` : "Foto ampliada"}</p>
          <button type="button" ref={closer} onClick={() => dialog.current?.close()}>Fechar<span aria-hidden="true"> ×</span></button>
        </div>
        <figure className={styles.viewerFigure} data-dismiss onPointerDown={event => { start.current = event.clientX; swiped.current = false; }} onPointerUp={up} onPointerCancel={() => { start.current = null; }}>
          <img key={current.full} src={current.full} alt={current.caption || "Portfólio do profissional"} draggable={false}/>
          {current.caption && <figcaption>{current.caption}</figcaption>}
        </figure>
        {photos.length > 1 && <div className={styles.viewerNav}>
          <button type="button" onClick={() => step(-1)} aria-label="Foto anterior"><span aria-hidden="true">←</span> Anterior</button>
          <button type="button" onClick={() => step(1)} aria-label="Próxima foto">Próxima <span aria-hidden="true">→</span></button>
        </div>}
      </>}
    </dialog>
  </>;
}
