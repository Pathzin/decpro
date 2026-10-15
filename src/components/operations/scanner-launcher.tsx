"use client";
import dynamic from "next/dynamic";
import {useState} from "react";
import {RouteSkeleton} from "@/components/ui/route-skeleton";
const Scanner=dynamic(()=>import("./scanner").then(module=>module.Scanner),{loading:()=> <RouteSkeleton kind="form" label="Preparando leitor de etiquetas…"/>});
export function ScannerLauncher({eventId}:{eventId:string}){const [open,setOpen]=useState(false);return open?<Scanner eventId={eventId}/>:<button className="outline-button" type="button" onClick={()=>setOpen(true)}>Escanear etiqueta ou digitar código →</button>;}
