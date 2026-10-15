import type {IconName} from "@/components/icon";
export const profileEventOptions: {value:string;label:string;icon:IconName}[] = [
 {value:"Casamento",label:"Casamentos",icon:"heart"},
 {value:"Aniversário",label:"Aniversários",icon:"cake"},
 {value:"Corporativo",label:"Corporativos",icon:"quotes"},
 {value:"Formatura",label:"Formaturas",icon:"clothing"},
 {value:"Debutante",label:"15 anos",icon:"glass"},
 {value:"Infantil",label:"Infantil",icon:"flower"},
 {value:"Eventos sociais",label:"Eventos sociais",icon:"clients"},
 {value:"Outros",label:"Outros",icon:"settings"},
];
// Existing free-form types remain selected and editable; no value is discarded.
export function eventOptionsFor(values:string[]){
 const normalize=(value:string)=>value.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/s$/,'');
 const known=profileEventOptions.map(option=>({...option,value:values.find(value=>normalize(value)===normalize(option.value)||normalize(value)===normalize(option.label))||option.value}));
 return [...known,...values.filter(value=>!known.some(option=>option.value===value)).map(value=>({value,label:value,icon:"events" as IconName}))];
}
export const profileAvailabilityOptions=[
 {value:"available",label:"Disponível",description:"Aceitando novos eventos",symbol:"✓"},
 {value:"limited",label:"Agenda limitada",description:"Poucas datas disponíveis",symbol:"◷"},
 {value:"unavailable",label:"Indisponível",description:"Agenda temporariamente fechada",symbol:"−"},
];
export const brazilianStates=["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
export const PROFILE_UPLOAD_BYTES=5*1024*1024;
