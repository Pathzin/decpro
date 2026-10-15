"use client";
import Link, {useLinkStatus} from "next/link";
import {useState,type ComponentProps} from "react";
function PendingHint(){const {pending}=useLinkStatus();return <span className="navigation-pending" data-pending={pending} aria-hidden="true"/>;}
// Large lists prefetch only the link the user approaches, rather than every row.
// Default Next prefetch remains partial for dynamic routes with loading.tsx.
export function IntentLink({children,className,prefetch,onPointerEnter,onFocus,...props}:ComponentProps<typeof Link>){
 const [intent,setIntent]=useState(false);
 return <Link {...props} className={[className,"intent-link"].filter(Boolean).join(" ")} prefetch={prefetch??(intent?null:false)} onPointerEnter={event=>{if(event.pointerType==="mouse")setIntent(true);onPointerEnter?.(event);}} onFocus={event=>{setIntent(true);onFocus?.(event);}}>{children}<PendingHint/></Link>;
}
