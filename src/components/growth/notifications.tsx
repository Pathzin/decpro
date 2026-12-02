import Link from 'next/link';import {ActionForm} from '@/components/action-form';import {readNotification,saveNotificationPreferences} from '@/app/notification-actions';import styles from './growth.module.css';
export type Inbox={total:number;unread:number;preferences:Record<string,boolean>;rows:{id:string;title:string;category:string;due_at:string;read_at?:string;link?:string;event_id?:string;lead_id?:string;quote_id?:string;task_id?:string}[]};
const categories=[['messages','Mensagens'],['commercial','Comercial e propostas'],['planning','Planejamento e eventos'],['finance','Registros financeiros'],['rsvp','RSVP'],['reviews','Avaliações']];
// Some notices are shared with the client and written to them ("Seu evento está próximo").
// In the provider and team inbox the same notice refers to the client's event.
const forProvider=(title:string)=>title.replace(/(?<!\p{L})([Ss])eu evento(?!\p{L})/gu,(_,s:string)=>s==='S'?'Evento do cliente':'evento do cliente');
const when=(value:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(value));
/** Notification center: one list, unread first by the server order, with inline actions. */
export function Notifications({data,client=false}:{data:Inbox;client?:boolean}){return <section className={styles.inbox} aria-labelledby="inbox-title">
 <header className={styles.inboxHead}><div><h1 id="inbox-title">Notificações</h1><p>{client?'Mensagens, propostas e lembretes do seu evento em um só lugar.':'Mensagens, solicitações e lembretes dos seus eventos contratados em um só lugar.'}</p></div><p className={styles.inboxCounts}><span data-tone={data.unread?'new':undefined}>{data.unread} {data.unread===1?'não lida':'não lidas'}</span><span>{data.total} no total</span></p></header>
 {data.rows.length?<ul className={styles.inboxList}>{data.rows.map(r=><li key={r.id} data-unread={!r.read_at||undefined}>
  <span className={styles.inboxDot} aria-hidden="true"/>
  <div className={styles.inboxBody}><p className={styles.inboxMeta}>{categories.find(([k])=>k===r.category)?.[1]||'Planejamento'} · <time dateTime={r.due_at}>{when(r.due_at)}</time>{!r.read_at&&<span className="sr-only"> · Não lida</span>}</p><h2>{client?r.title:forProvider(r.title)}</h2></div>
  <div className={styles.inboxActions}><Link className={styles.inboxOpen} href={r.link||(r.event_id?`${client?'/cliente/planejamento':'/eventos'}/${r.event_id}${client?'':'/planejamento'}`:r.lead_id?`/comercial/leads/${r.lead_id}`:'/comercial/followups')}>Abrir</Link>
   {!r.read_at&&<ActionForm className={styles.inboxRead} action={readNotification} submitLabel="Marcar como lida"><input type="hidden" name="id" value={r.id}/></ActionForm>}
   <ActionForm className={styles.inboxRead} action={readNotification} submitLabel="Dispensar"><input type="hidden" name="id" value={r.id}/><input type="hidden" name="dismiss" value="yes"/></ActionForm></div>
 </li>)}</ul>:<div className={styles.inboxEmpty} role="status"><span aria-hidden="true">✓</span><h2>Tudo em dia</h2><p>{client?'Quando um profissional responder, enviar uma proposta ou um prazo se aproximar, você verá aqui.':'Quando um cliente enviar uma mensagem ou uma solicitação, ou quando um prazo de evento contratado se aproximar, você verá aqui.'}</p></div>}
 <details className={styles.inboxPrefs}><summary>Preferências de notificação</summary><p>Escolha o que aparece na sua central.</p><ActionForm className={styles.inboxPrefsForm} action={saveNotificationPreferences} submitLabel="Salvar preferências">{categories.map(([k,l])=><label key={k}><input type="checkbox" role="switch" name={k} defaultChecked={data.preferences[k]!==false}/>{l}</label>)}</ActionForm></details>
</section>;}
