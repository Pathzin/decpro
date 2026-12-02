import type {Metadata} from 'next';import {notFound} from 'next/navigation';import {anonymousClient} from '@/lib/public-data';import {ActionForm} from '@/components/action-form';import {lookupSharedGuest} from '@/app/event-site-actions';import {InviteHero,inviteTheme} from '@/components/event-sites/public-site';import styles from '@/components/event-sites/site.module.css';
type Shared={slug:string;title:string;accent:string|null;background:string|null;date:string;venue:string|null;city:string|null;state:string|null};
export const metadata:Metadata={title:'Confirme sua presença',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function Page({params}:{params:Promise<{code:string}>}){const{code}=await params;if(!/^[0-9a-f]{12}$/.test(code))notFound();const{data}=await anonymousClient().rpc('decpro_public_share_event',{p_code:code});const e=data as Shared|null;
 if(!e)return <main className={`${styles.site} ${styles.invite}`} style={inviteTheme()}><div className={styles.flow}><section className={styles.block}><h2>Convite indisponível</h2><p className={styles.muted}>Este link não está recebendo respostas. Fale com quem enviou o convite.</p></section></div></main>;
 return <main className={`${styles.site} ${styles.invite}`} style={inviteTheme(e.accent,e.background)}>
  <InviteHero title={e.title} date={e.date} venue={e.venue} city={e.city} state={e.state}/>
  <div className={styles.flow}><section className={styles.block} id="rsvp">
   <p className={styles.rsvpHello}>Confirme sua presença</p>
   <p className={styles.muted}>Para sabermos que é você, digite seu nome e os 4 últimos dígitos do seu celular.</p>
   <ActionForm className={styles.rsvpForm} action={lookupSharedGuest} submitLabel="Continuar" pendingLabel="Procurando…"><input type="hidden" name="code" value={code}/><label>Nome e sobrenome<input name="name" required autoComplete="name" maxLength={200} placeholder="Ex.: Ana Souza"/></label><label>4 últimos dígitos do celular<input name="digits" required inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4} autoComplete="off" placeholder="1234"/></label></ActionForm>
   <p className={styles.shareHelp}><strong>Não encontrou seu nome?</strong> Confira se digitou como está no convite. Se ainda não der certo, fale com o anfitrião da festa ou com quem enviou este link para você.</p>
  </section></div>
  <footer className={styles.inviteFooter}>Convite feito com Romam</footer>
 </main>;}
