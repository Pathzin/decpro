import {Icon,type IconName} from "@/components/icon";
import s from "./profile-editor.module.css";
export function ProfileHeading(){return <header className={s.heading}><div><p className={s.eyebrow}>Seu espaço de trabalho</p><h1>Perfil público</h1><p>Como clientes veem você no Romam. Perfis com fotos, apresentação e horários recebem mais pedidos.</p></div></header>;}
export function ProfileCardHeading({icon,title,description}:{icon:IconName;title:string;description:string}){return <header className={s.cardHeading}><span className={s.cardIcon}><Icon name={icon}/></span><div><h2>{title}</h2><p>{description}</p></div></header>;}
