import {normalizeText,validCity} from "@/lib/registration-fields";
import {brazilianStates} from "./profile-options";

export type ServiceArea={city:string;state:string};
export const serviceAreaKey=({city,state}:ServiceArea)=>normalizeText(city).normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase()+":"+state.trim().toUpperCase();
export function normalizeServiceAreas(areas:ServiceArea[]):ServiceArea[]{
 const seen=new Set<string>();
 return areas.map(area=>({city:normalizeText(area.city),state:area.state.trim().toUpperCase()})).filter(area=>{const key=serviceAreaKey(area);if(seen.has(key))return false;seen.add(key);return true;});
}
export function serviceAreaError(area:ServiceArea):string|null{
 if(!validCity(normalizeText(area.city)))return "Informe uma cidade válida para adicionar a região.";
 if(!brazilianStates.includes(area.state.trim().toUpperCase()))return "Selecione uma UF válida para adicionar a região.";
 return null;
}
export function parseServiceAreas(raw:FormDataEntryValue|null):ServiceArea[]{
 if(raw===null||raw==="")return [];
 if(typeof raw!=="string"||raw.length>32768)throw Error("Invalid service areas");
 // The existing RPC adds the base city to its maximum of 100 additional rows.
 const rows:unknown=JSON.parse(raw);
 if(!Array.isArray(rows)||rows.length>101||rows.some(row=>!row||typeof row!=="object"||typeof row.city!=="string"||typeof row.state!=="string"||serviceAreaError(row)))throw Error("Invalid service areas");
 return normalizeServiceAreas(rows);
}
