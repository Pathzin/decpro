"use client";
import {useEffect,useState} from "react";
import {readSiteSupport} from "@/app/site-support-actions";
export function SupportRead({id}:{id:string}){const [error,setError]=useState("");useEffect(()=>{let active=true;void readSiteSupport(id).then(result=>{if(active&&result.error)setError(result.error);}).catch(()=>{if(active)setError("Não foi possível marcar o atendimento como lido.");});return()=>{active=false;};},[id]);return error?<p role="alert">{error}</p>:null;}
