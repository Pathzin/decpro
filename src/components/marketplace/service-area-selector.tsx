"use client";
import {useId,useState} from "react";
import {brazilianStates} from "@/lib/marketplace/profile-options";
import {normalizeServiceAreas,serviceAreaError,serviceAreaKey,type ServiceArea} from "@/lib/marketplace/service-areas";
import s from "./profile-editor.module.css";

export function ServiceAreaSelector({areas,base,onChange}:{areas:ServiceArea[];base?:ServiceArea;onChange?:(areas:ServiceArea[])=>void}){
 const [localAreas,setLocalAreas]=useState(()=>normalizeServiceAreas(areas));
 const stored=onChange?areas:localAreas,write=onChange||setLocalAreas;
 const baseRows=base?stored.filter(area=>serviceAreaKey(area)===serviceAreaKey(base)):[];
 const selected=base?stored.filter(area=>serviceAreaKey(area)!==serviceAreaKey(base)):stored;
 const update=(next:ServiceArea[])=>write([...baseRows,...next]);
 const [city,setCity]=useState(""),[state,setState]=useState(""),[error,setError]=useState(""),id=useId();
 function add(){
  const area={city,state},invalid=serviceAreaError(area);
  if(invalid){setError(invalid);return;}
  if(base&&serviceAreaKey(area)===serviceAreaKey(base)){setError("Esta cidade já é a cidade base, incluída automaticamente no atendimento.");return;}
  if(selected.some(row=>serviceAreaKey(row)===serviceAreaKey(area))){setError("Esta região já foi adicionada.");return;}
  if(selected.length>=100){setError("Você pode selecionar até 100 regiões.");return;}
  update(normalizeServiceAreas([...selected,area]));setCity("");setState("");setError("");
 }
 return <div className={s.serviceAreas}>
  <input type="hidden" name="areas" value={JSON.stringify(stored)}/>
  <p className={s.regionTitle}>Adicionar região atendida</p>
  <div className={s.regionFields}>
   <label htmlFor={`${id}-city`}>Cidade<input id={`${id}-city`} name="region_city" value={city} maxLength={100} placeholder="Ex.: Cândido Mota" onChange={event=>{setCity(event.target.value);setError("");}} aria-describedby={error?`${id}-error`:undefined}/></label>
   <label htmlFor={`${id}-state`}>UF<select id={`${id}-state`} name="region_state" value={state} onChange={event=>{setState(event.target.value);setError("");}} aria-describedby={error?`${id}-error`:undefined}><option value="">UF</option>{brazilianStates.map(uf=><option key={uf} value={uf}>{uf}</option>)}</select></label>
  </div>
  <button className={s.regionAdd} type="button" onClick={add}>+ Adicionar região</button>
  {error&&<p id={`${id}-error`} className={s.error} role="alert">{error}</p>}
  <p className={s.regionTitle}>Regiões atendidas:</p>
  {selected.length?<ul className={s.regionChips} aria-label="Regiões atendidas">{selected.map((area,index)=><li key={serviceAreaKey(area)}><span>{area.city} - {area.state}</span><button type="button" aria-label={`Remover região ${area.city} - ${area.state}`} onClick={()=>{update(selected.filter((_,position)=>position!==index));setError("");}}>×</button></li>)}</ul>:<p className={s.note}>Sem regiões adicionais. A cidade base já está incluída no atendimento.</p>}
 </div>;
}
