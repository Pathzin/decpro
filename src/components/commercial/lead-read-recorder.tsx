"use client";
import { useEffect,useTransition } from "react";
import { recordCommercialLeadRead } from "@/app/comercial/actions";
export function LeadReadRecorder({id}:{id:string}){const [,start]=useTransition();useEffect(()=>{start(async()=>{await recordCommercialLeadRead(id);});},[id]);return null;}
