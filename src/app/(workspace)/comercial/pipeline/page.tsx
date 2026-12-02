import { commercialOptions,leadPage } from "@/lib/commercial/data";
import { page,type Search } from "@/lib/marketplace/data";
import { WorkspaceShell } from "@/components/workspace/shell";
import { CommercialNav } from "@/components/commercial/navigation";
import { Pipeline } from "@/components/commercial/pipeline";
export default async function Page({searchParams}:{searchParams:Promise<Search>}){const search=await searchParams,{workspace,options}=await commercialOptions();const stages=options.filter(option=>option.kind==="stage").map(stage=>({...stage,label:stage.id==="proposta"?"Proposta enviada":stage.label}));const columns=await Promise.all(stages.map(async stage=>{const num=page({page:search[`page_${stage.id}`]});const data=await leadPage({stage:stage.id,page:String(num)});return {stage:stage.id,rows:data.rows,total:data.total,page:num};}));return <WorkspaceShell workspace={workspace} title="Funil de vendas" description="Em que etapa está cada negociação, do primeiro contato ao contrato. Mude a etapa quando a conversa avançar."><CommercialNav active="pipeline"/><Pipeline columns={columns} stages={stages} search={search}/></WorkspaceShell>;}
