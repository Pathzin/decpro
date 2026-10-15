import {Icon,type IconName} from "@/components/icon";
import s from "./profile-editor.module.css";
export function ProfileHeading(){return <header className={s.heading}><div><p className={s.eyebrow}>Seu espaço de trabalho</p><h1>Perfil público</h1><p>Sua apresentação no marketplace, sob seu controle.</p></div><aside className={s.tip}><span><Icon name="light"/></span><div><strong>Dica DecPro</strong><p>Um perfil completo gera mais visualizações e aumenta suas chances de ser contratado.</p></div></aside></header>;}
export function ProfileCardHeading({icon,title,description}:{icon:IconName;title:string;description:string}){return <header className={s.cardHeading}><span className={s.cardIcon}><Icon name={icon}/></span><div><h2>{title}</h2><p>{description}</p></div></header>;}
