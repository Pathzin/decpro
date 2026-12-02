"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState, type KeyboardEvent } from "react";
import s from "./portal.module.css";

export type GalleryItem = { id: string; src: string | null; caption: string | null };

// Grade do portfólio com visualização ampliada. O <dialog> modal torna o resto
// da página inerte (foco preso), fecha com Esc e devolve o foco à miniatura.
export function PortfolioGallery({ items, label = "Portfólio do profissional" }: { items: GalleryItem[]; label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const viewable = items.filter(item => item.src);
  const [index, setIndex] = useState(0);
  const current = viewable[index];

  function open(item: GalleryItem, button: HTMLButtonElement) {
    opener.current = button;
    setIndex(Math.max(0, viewable.findIndex(row => row.id === item.id)));
    dialog.current?.showModal();
    closer.current?.focus();
  }
  const step = (delta: number) => setIndex(value => (value + delta + viewable.length) % viewable.length);
  function keys(event: KeyboardEvent<HTMLDialogElement>) {
    if (viewable.length < 2) return;
    if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
  }

  return <>
    <ul className={s.gallery} aria-label={label}>
      {items.map(item => <li key={item.id}>
        <figure>
          {item.src
            ? <button type="button" className={s.galleryButton} onClick={event => open(item, event.currentTarget)} aria-label={`Ampliar imagem: ${item.caption || "foto do portfólio"}`} aria-haspopup="dialog">
                <img src={item.src} alt="" width={640} height={480} loading="lazy"/>
              </button>
            : null}
          {item.caption && <figcaption>{item.caption}</figcaption>}
        </figure>
      </li>)}
    </ul>
    <dialog ref={dialog} className={s.lightbox} aria-label="Imagem ampliada do portfólio" onKeyDown={keys} onClose={() => opener.current?.focus()}>
      {current && <>
        <div className={s.lightboxBar}>
          <p aria-live="polite">{viewable.length > 1 ? `Imagem ${index + 1} de ${viewable.length}` : "Imagem ampliada"}</p>
          <button type="button" className={s.lightboxClose} ref={closer} onClick={() => dialog.current?.close()}>Fechar<span aria-hidden="true"> ×</span></button>
        </div>
        <figure className={s.lightboxFigure}>
          <img key={current.id} src={current.src!} alt={current.caption || "Portfólio do profissional"}/>
          {current.caption && <figcaption>{current.caption}</figcaption>}
        </figure>
        {viewable.length > 1 && <div className={s.lightboxNav}>
          <button type="button" onClick={() => step(-1)} aria-label="Imagem anterior"><span aria-hidden="true">←</span> Anterior</button>
          <button type="button" onClick={() => step(1)} aria-label="Próxima imagem">Próxima <span aria-hidden="true">→</span></button>
        </div>}
      </>}
    </dialog>
  </>;
}
