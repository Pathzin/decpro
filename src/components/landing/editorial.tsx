import type {ReactNode} from "react";
import Link from "next/link";
import {Icon} from "@/components/icon";
import {landingAccess} from "@/lib/landing-destination";
import {resourceShortcuts} from "./client-resources";
import s from "./editorial.module.css";
import {LandingBotanicalBackground} from "./botanical-background";

export function LandingFeatureStrip({children}:{children?:ReactNode}){
 return <section className={s.ecosystem} id="ecossistema" aria-label="Recursos do DecPro"><LandingBotanicalBackground placement="ecosystem"/><div className={s.inner}>
  <nav className={s.features} aria-label="Ferramentas do seu evento">{resourceShortcuts.map(item=><Link href={landingAccess(item.path)} key={item.title} prefetch={false}><Icon name={item.icon}/><strong>{item.title}</strong><small>{item.description}</small></Link>)}</nav>
  <div className={s.discovery}>{children}</div>
 </div></section>;
}
const steps=[
 {title:"Pesquise",description:"Encontre fornecedores por categoria, cidade ou tipo de evento.",icon:"search"},
 {title:"Compare",description:"Explore perfis, avaliações, portfólios e solicite orçamentos.",icon:"clients"},
 {title:"Contrate",description:"Converse diretamente, tire suas dúvidas e feche com segurança.",icon:"quotes"},
 {title:"Celebre",description:"Conte com profissionais de confiança para viver um evento inesquecível.",icon:"glass"},
];
export function EventJourneys(){return <section className={s.how} id="como-funciona" aria-labelledby="how-title"><LandingBotanicalBackground placement="how"/><div className={`${s.inner} ${s.howLayout}`}><div className={s.howIntro}><p className={s.eyebrow}>COMO FUNCIONA</p><h2 id="how-title">Do sonho à<br/> realidade, <em>em<br/> quatro passos</em></h2><p>Uma experiência simples, segura e eficiente para você encontrar os melhores fornecedores para o seu evento.</p></div><ol className={s.steps}>{steps.map((step,i)=><li key={step.title}><span className={s.number}>{i+1}</span><span className={s.stepIcon}><Icon name={step.icon}/></span><h3>{step.title}</h3><p>{step.description}</p></li>)}</ol></div></section>;}
export function Differentials(){return <section className={s.why} id="por-que-decpro" aria-labelledby="differences-title"><LandingBotanicalBackground placement="why"/><div className={`${s.inner} ${s.whyLayout}`}><div className={s.copy}><p className={s.eyebrow}>POR QUE DECPRO? <span aria-hidden="true"/></p><h2 id="differences-title">Tudo conectado,<br/>com elegância.</h2><p>Da inspiração à realização, em um só lugar.</p></div><div className={s.benefits}>{[["Confiança","Profissionais verificados e avaliações reais.","shield"],["Organização","Ferramentas para um planejamento simples.","light"],["Experiência única","Mais tempo para o que realmente importa.","heart"]].map(([title,text,icon])=><article key={title}><Icon name={icon}/><h3>{title}</h3><p>{text}</p></article>)}</div></div></section>;}
export function LandingClosing(){return <section className={s.closing} id="comecar" aria-labelledby="cta-title"><LandingBotanicalBackground placement="closing"/><div><p className={s.eyebrow}>SEU PRÓXIMO EVENTO <span aria-hidden="true"/></p><h2 id="cta-title">Começa aqui.</h2><p>Encontre os melhores profissionais e transforme<br className={s.desktopBreak}/> suas ideias em momentos inesquecíveis.</p><Link href="/cadastro" className={s.primary}>Começar agora <span aria-hidden="true">→</span></Link></div></section>;}
