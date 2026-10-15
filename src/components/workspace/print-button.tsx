"use client";
export function PrintButton({href}: {href?:string}) { return <button className="outline-button" onClick={() => href ? window.open(href,"_blank","noopener,noreferrer") : window.print()}>Imprimir / salvar PDF</button>; }
