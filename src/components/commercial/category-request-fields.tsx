"use client";
import {useState} from "react";
import {ServiceFields} from "@/components/events/service-wizard";
import type {CategoryCapabilities} from "@/lib/category-capabilities";
export function CategoryRequestFields({config}:{config:CategoryCapabilities}){const [value,setValue]=useState<Record<string,string>>({});return <details className="service-step"><summary>Detalhes do serviço (opcional)</summary><ServiceFields config={config} value={value} onChange={(key,text)=>setValue(current=>({...current,[key]:text}))}/><input type="hidden" name="service_details" value={JSON.stringify(value)}/></details>;}
