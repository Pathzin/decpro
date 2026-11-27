"use client";
import {useEffect,useRef,type ReactNode} from "react";

/** One delegated pointer listener for a whole region. Any descendant matching
 *  `selector` receives --tilt-x / --tilt-y / --glare-x / --glare-y and a
 *  data-tilting flag while hovered; CSS decides what to do with them.
 *  Inert on touch devices and under reduced motion. */
export function TiltScope({selector,max=6,className,children}:{selector:string;max?:number;className?:string;children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const root=ref.current;if(!root)return;
  const fine=window.matchMedia("(hover:hover) and (pointer:fine)"),calm=window.matchMedia("(prefers-reduced-motion:reduce)");
  if(!fine.matches||calm.matches)return;
  let frame=0,active:HTMLElement|null=null;
  const reset=(el:HTMLElement)=>{el.style.setProperty("--tilt-x","0deg");el.style.setProperty("--tilt-y","0deg");delete el.dataset.tilting;};
  const move=(event:PointerEvent)=>{
   const target=(event.target as Element|null)?.closest<HTMLElement>(selector)??null;
   if(active&&active!==target)reset(active);
   active=target&&root.contains(target)?target:null;
   if(!active)return;
   const el=active;
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{const box=el.getBoundingClientRect(),x=(event.clientX-box.left)/box.width,y=(event.clientY-box.top)/box.height;el.style.setProperty("--tilt-x",`${((.5-y)*max).toFixed(2)}deg`);el.style.setProperty("--tilt-y",`${((x-.5)*max).toFixed(2)}deg`);el.style.setProperty("--glare-x",`${(x*100).toFixed(1)}%`);el.style.setProperty("--glare-y",`${(y*100).toFixed(1)}%`);el.dataset.tilting="true";});
  };
  const leave=()=>{cancelAnimationFrame(frame);if(active)reset(active);active=null;};
  root.addEventListener("pointermove",move);root.addEventListener("pointerleave",leave);
  return()=>{cancelAnimationFrame(frame);root.removeEventListener("pointermove",move);root.removeEventListener("pointerleave",leave);};
 },[selector,max]);
 return <div ref={ref} className={className}>{children}</div>;
}
