"use client";
import {useEffect,useRef,type ComponentProps,type ElementType} from "react";

/** Pointer-driven perspective tilt. Purely decorative: it only writes the CSS
 *  variables --tilt-x / --tilt-y / --glare-x / --glare-y on the element, so the
 *  styling decides what moves. Inert on touch devices and reduced motion. */
export function Tilt<T extends ElementType="div">({as,max=6,className,children,...props}:{as?:T;max?:number}&Omit<ComponentProps<T>,"as">){
 const ref=useRef<HTMLElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const fine=window.matchMedia("(hover:hover) and (pointer:fine)"),calm=window.matchMedia("(prefers-reduced-motion:reduce)");
  if(!fine.matches||calm.matches)return;
  let frame=0;
  const move=(event:PointerEvent)=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const box=el.getBoundingClientRect(),x=(event.clientX-box.left)/box.width,y=(event.clientY-box.top)/box.height;el.style.setProperty("--tilt-x",`${((.5-y)*max).toFixed(2)}deg`);el.style.setProperty("--tilt-y",`${((x-.5)*max).toFixed(2)}deg`);el.style.setProperty("--glare-x",`${(x*100).toFixed(1)}%`);el.style.setProperty("--glare-y",`${(y*100).toFixed(1)}%`);el.dataset.tilting="true";});};
  const leave=()=>{cancelAnimationFrame(frame);el.style.setProperty("--tilt-x","0deg");el.style.setProperty("--tilt-y","0deg");delete el.dataset.tilting;};
  el.addEventListener("pointermove",move);el.addEventListener("pointerleave",leave);
  return()=>{cancelAnimationFrame(frame);el.removeEventListener("pointermove",move);el.removeEventListener("pointerleave",leave);};
 },[max]);
 const Element=(as||"div") as ElementType;
 return <Element ref={ref} className={className} {...props}>{children}</Element>;
}
