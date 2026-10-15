"use client";
import { useEffect,useTransition } from "react";
import { recordProposalView } from "@/app/comercial/actions";
export function ProposalViewRecorder({id,version}:{id:string;version:number}){const [,start]=useTransition();useEffect(()=>{start(async()=>{await recordProposalView(id,version);});},[id,version]);return null;}
