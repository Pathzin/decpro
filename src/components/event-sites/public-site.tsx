/* eslint-disable @next/next/no-img-element */
import type {CSSProperties,ReactNode} from 'react';import type {SiteDTO,InvitationDTO,PublicGifts,FamilyInvite} from '@/lib/event-sites/types';import {GiftList} from './gifts';import {RsvpForm,FamilyRsvp} from './rsvp-form';import styles from './site.module.css';
const labels:Record<string,string>={story:'Nossa história',countdown:'Contagem regressiva',venue:'Local',schedule:'Programação',dress_code:'Traje',gallery:'Galeria',rsvp:'Confirme sua presença',faq:'Perguntas frequentes',gifts:'Lista de presentes'};
const zone={timeZone:'America/Sao_Paulo'} as const;
// "A definir" is the placeholder a personal event starts with; guests see a friendlier text.
const knownVenue=(venue?:string|null)=>venue&&venue.trim()&&venue.trim().toLowerCase()!=='a definir'?venue.trim():null;
export function inviteTheme(accent?:string|null,background?:string|null){return {'--site-accent':accent||'#536349','--site-background':background||'#fffdf8'} as CSSProperties;}

// The top of every invitation: who is celebrating, when and where.
export function InviteHero({title,subtitle,description,date,time,venue,city,state,cover}:{title:string;subtitle?:string|null;description?:string|null;date:string;time?:string|null;venue?:string|null;city?:string|null;state?:string|null;cover?:string|null}){
 const day=new Date(`${date}T12:00:00-03:00`),place=knownVenue(venue),region=[city,state].filter(Boolean).join(' - ');
 return <header id="inicio" className={styles.inviteHero}>
  {cover&&<img className={styles.inviteCover} src={cover} alt=""/>}
  <p className={styles.invitePill}>Você está convidado</p>
  <h1>{title}</h1>
  {subtitle&&<p className={styles.inviteSubtitle}>{subtitle}</p>}
  <div className={styles.inviteWhen}>
   <div className={styles.inviteDate} aria-hidden="true"><span>{new Intl.DateTimeFormat('pt-BR',{weekday:'short',...zone}).format(day).replace('.','')}</span><strong>{new Intl.DateTimeFormat('pt-BR',{day:'2-digit',...zone}).format(day)}</strong><span>{new Intl.DateTimeFormat('pt-BR',{month:'short',...zone}).format(day).replace('.','')}</span></div>
   <div className={styles.inviteWhenText}><p>{new Intl.DateTimeFormat('pt-BR',{dateStyle:'full',...zone}).format(day)}</p>{time&&<p>às {time.slice(0,5)}</p>}<p>{place||'Local a confirmar'}{region?` · ${region}`:''}</p></div>
  </div>
  {description&&<p className={styles.inviteDescription}>{description}</p>}
 </header>;
}
const Block=({id,title,wide=false,children}:{id:string;title?:string;wide?:boolean;children:ReactNode})=><section id={id} className={`${styles.block} ${wide?styles.blockWide:''}`}>{title&&<h2>{title}</h2>}{children}</section>;

export function PublicEventSite({site,invitation,family=null,gifts=null,preview=false}:{site:SiteDTO;invitation?:InvitationDTO|null;family?:FamilyInvite|null;gifts?:PublicGifts|null;preview?:boolean}){
 const image=(file:string)=>`/e/${site.slug}/imagem/${file}${preview?'?preview=1':''}`,place=knownVenue(site.venue),map=encodeURIComponent([place,site.address,site.city,site.state].filter(Boolean).join(', '));
 const days=Math.ceil((Date.parse(`${site.date}T00:00:00-03:00`)-Date.parse(`${site.today||site.date}T00:00:00-03:00`))/86400000);
 // RSVP first, gifts last: the guest answers before anything else.
 // A section the host left empty is not shown to guests.
 const filled=(k:string)=>k==='story'?!!site.story?.trim():k==='dress_code'?!!site.dress_code?.trim():k==='gallery'?site.gallery.length>0:k==='faq'?site.faq.length>0:k==='schedule'?site.schedule.length>0:true;
 const order=[...site.sections].filter(filled).sort((x,y)=>(x==='rsvp'?-1:x==='gifts'?1:0)-(y==='rsvp'?-1:y==='gifts'?1:0));
 const confirmed=invitation?.rsvp==='confirmed',declined=invitation?.rsvp==='declined',group=family&&family.members.length>1?family:null;
 const answered=group?group.members.every(m=>m.rsvp==='confirmed'||m.rsvp==='declined'):confirmed||declined,someoneGoing=group?group.members.some(m=>m.rsvp==='confirmed'):confirmed;
 const status:Record<string,string>={confirmed:'✓ Vai',declined:'✕ Não vai',pending:'Aguardando'};
 const demoGuest:InvitationDTO={name:'Convidado',rsvp:'pending',companions:0,max_companions:2,dietary_editable:false};
 const rsvp=invitation&&group?<>
   <p className={styles.rsvpHello}>Olá, {invitation.name.split(' ')[0]}!</p>
   <p className={styles.muted}>{group.group?`Este convite é para ${group.group}.`:'Este convite é para vocês.'} {answered?'Estas são as respostas registradas:':'Marque quem vai e quem não vai. Cada pessoa pode ter uma resposta diferente.'}</p>
   {answered&&<ul className={styles.familyDone}>{group.members.map(m=><li key={m.id}>{m.name}<span data-status={m.rsvp}>{status[m.rsvp]||status.pending}</span></li>)}</ul>}
   {someoneGoing&&site.sections.includes('gifts')&&<a className={styles.rsvpGift} href="#gifts">Escolher um presente</a>}
   <FamilyRsvp slug={site.slug} family={group} message={invitation.message} collapsed={answered}/>
  </>:invitation?<>
   <p className={styles.rsvpHello}>Olá, {invitation.name.split(' ')[0]}!</p>
   {confirmed?<div className={styles.rsvpDone}><span aria-hidden="true">✓</span><div><strong>Presença confirmada</strong><p>Até lá!</p></div></div>
    :declined?<div className={styles.rsvpDone} data-declined><span aria-hidden="true">♥</span><div><strong>Obrigado por avisar</strong><p>Sentiremos sua falta.</p></div></div>:null}
   {confirmed&&site.sections.includes('gifts')&&<a className={styles.rsvpGift} href="#gifts">Escolher um presente</a>}
   <RsvpForm slug={site.slug} invitation={invitation} collapsed={confirmed||declined}/>
  </>:preview?<><p className={styles.rsvpHello}>Olá, convidado!</p><RsvpForm slug={site.slug} invitation={demoGuest} demo/></>
  :<p className={styles.muted}>A confirmação de presença é feita pelo link que você recebeu de quem está organizando a festa.</p>;
 const content=(k:string):ReactNode=>k==='story'?<p className={styles.text}>{site.story}</p>
  :k==='countdown'?<div className={styles.countdown}>{days>0?<><strong>{days}</strong><span>{days===1?'dia para a festa':'dias para a festa'}</span></>:days===0?<strong className={styles.countdownToday}>É hoje!</strong>:<span>Obrigado por celebrar com a gente.</span>}</div>
  :k==='venue'?<><h3>{place||'Local a confirmar'}</h3>{site.address&&<p>{site.address}</p>}{(site.city||site.state)&&<p className={styles.muted}>{[site.city,site.state].filter(Boolean).join(' - ')}</p>}{(place||site.address)&&<div className={styles.mapLinks}><a href={`https://www.google.com/maps/search/?api=1&query=${map}`} target="_blank" rel="noopener noreferrer">Abrir no Google Maps</a><a href={`https://waze.com/ul?q=${map}&navigate=yes`} target="_blank" rel="noopener noreferrer">Abrir no Waze</a></div>}</>
  :k==='schedule'?<ol className={styles.timeline}>{site.schedule.map((r,i)=><li key={i}><time>{r.time.slice(0,5)}{r.day_offset?<small>{r.day_offset===1?'dia seguinte':`dia ${r.day_offset>0?'+':''}${r.day_offset}`}</small>:null}</time><div><strong>{r.activity}</strong>{r.venue&&<p>{r.venue}</p>}</div></li>)}</ol>
  :k==='dress_code'?<p className={styles.text}>{site.dress_code}</p>
  :k==='gallery'?<div className={styles.galleryGrid}>{site.gallery.map(file=><img src={image(file)} key={file} loading="lazy" alt="Foto do evento"/>)}</div>
  :k==='faq'?<div className={styles.faqList}>{site.faq.map((f,i)=><details className={styles.faq} key={i}><summary>{f.question}</summary><p className={styles.text}>{f.answer}</p></details>)}</div>
  :k==='gifts'?<GiftList gifts={gifts} slug={site.slug} preview={preview}/>
  :k==='rsvp'?rsvp:null;
 return <main className={`${styles.site} ${styles.invite} ${styles[site.template]||''}`} style={inviteTheme(site.accent,site.background)}>
  {preview&&<p className={styles.previewBar}>Pré-visualização: é assim que o convidado vê. Nada é enviado daqui.</p>}
  {order.length>4&&<nav className={styles.inviteNav} aria-label="Partes do convite">{order.map(k=><a href={`#${k}`} key={k}>{labels[k]}</a>)}</nav>}
  <InviteHero title={site.title} subtitle={site.subtitle} description={site.description} date={site.date} time={site.time} venue={site.venue} city={site.city} state={site.state} cover={site.cover?image(site.cover):null}/>
  <div className={styles.flow}>{order.map(k=><Block key={k} id={k} title={k==='rsvp'&&invitation?undefined:labels[k]} wide={k==='gifts'||k==='gallery'}>{content(k)}</Block>)}</div>
  <footer className={styles.inviteFooter}>Convite feito com Romam</footer>
 </main>;
}
