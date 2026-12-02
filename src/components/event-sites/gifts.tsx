/* eslint-disable @next/next/no-img-element */
import type {SupabaseClient} from '@supabase/supabase-js';import {rpc} from '@/lib/marketplace/data';import {ActionForm} from '@/components/action-form';import {saveGift,deleteGift,reserveGift} from '@/app/gift-actions';import type {GiftDTO,ManagedGift,PublicGifts} from '@/lib/event-sites/types';import styles from './site.module.css';

const money=(value?:number|null)=>value==null?null:new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(value));
const priceInput=(value?:number|null)=>value==null?'':Number(value).toFixed(2).replace('.',',');
const store=(url:string)=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return 'loja';}};

function GiftFields({gift}:{gift?:ManagedGift}){
 return <>
  <label>Nome do presente<input name="title" required maxLength={160} defaultValue={gift?.title} placeholder="Jogo de taças de cristal"/></label>
  <label>Descrição (opcional)<textarea name="description" maxLength={600} defaultValue={gift?.description||''} placeholder="Cor, tamanho, modelo ou qualquer detalhe que ajude o convidado."/></label>
  <div className={styles.grid}>
   <label>Link da loja (opcional)<input name="store_url" type="url" inputMode="url" maxLength={600} defaultValue={gift?.store_url||''} placeholder="https://"/></label>
   <label>Preço de referência (opcional)<input name="price" inputMode="decimal" maxLength={12} defaultValue={priceInput(gift?.price)} placeholder="249,90"/></label>
   <label>Quantidade<input name="quantity" type="number" min={Math.max(1,gift?.reserved||0)} max={50} defaultValue={gift?.quantity||1} required/></label>
  </div>
  <label>{gift?.image?'Trocar a foto (opcional)':'Foto (opcional, até 3 MB)'}<input name="image" type="file" accept="image/jpeg,image/png,image/webp"/></label>
  {gift?.image&&<label className={styles.check}><input type="checkbox" name="remove_image"/>Remover a foto atual</label>}
 </>;
}

/** Host panel. Shows how many units guests reserved, never who reserved them. */
export async function GiftManager({supabase,event,slug,enabled}:{supabase:SupabaseClient;event:string;slug:string;enabled:boolean}){
 let gifts:ManagedGift[];
 // The registry migration may not be applied yet in every environment.
 try{gifts=await rpc<ManagedGift[]>(supabase,'decpro_event_gifts_manage',{p_event:event});}catch{return <><h2>Lista de presentes</h2><p className={styles.notice} role="status">A lista de presentes ainda não está disponível. Tente novamente mais tarde.</p></>;}
 const reserved=gifts.reduce((sum,gift)=>sum+Math.min(gift.reserved,gift.quantity),0),total=gifts.reduce((sum,gift)=>sum+gift.quantity,0);
 return <>
  <h2>Lista de presentes</h2>
  <p>Cadastre os presentes que você gostaria de ganhar. Os convidados escolhem pelo site do evento, usando o link individual do convite. Um presente escolhido fica indisponível para os demais. Por privacidade, você vê apenas que foi reservado, nunca quem reservou.</p>
  {!enabled&&<p className={styles.notice} role="status">A seção “Lista de presentes” está desligada no site. Ative-a em Editar → Seções para os convidados verem a lista.</p>}
  {gifts.length>0&&<p className={styles.giftSummary}><strong>{reserved} de {total}</strong> {total===1?'presente reservado':'presentes reservados'}</p>}
  <div className={styles.giftGrid}>{gifts.map(gift=><article key={gift.id} className={styles.giftCard}>
   <div className={styles.giftPhoto}>{gift.image?<img src={`/e/${slug}/imagem/${gift.image.replace('.optimized.webp','.thumb.webp')}?preview=1`} alt="" loading="lazy"/>:<span aria-hidden="true">🎁</span>}</div>
   <div className={styles.giftBody}>
    <h3>{gift.title}</h3>
    {money(gift.price)&&<p className={styles.giftPrice}>{money(gift.price)}</p>}
    <p className={styles.giftStatus} data-state={gift.reserved>=gift.quantity?'taken':gift.reserved?'partial':'free'}>{gift.reserved>=gift.quantity?'Reservado':gift.reserved?`${gift.reserved} de ${gift.quantity} reservados`:gift.quantity>1?`${gift.quantity} disponíveis`:'Disponível'}</p>
    <details><summary>Editar</summary>
     <ActionForm className={styles.form} action={saveGift} submitLabel="Salvar presente"><input type="hidden" name="event" value={event}/><input type="hidden" name="id" value={gift.id}/><GiftFields gift={gift}/></ActionForm>
     <ActionForm className={styles.form} action={deleteGift} submitLabel="Remover da lista"><input type="hidden" name="event" value={event}/><input type="hidden" name="id" value={gift.id}/>{gift.reserved>0&&<p>Este presente já foi reservado por um convidado. Ao remover, a reserva também some.</p>}</ActionForm>
    </details>
   </div>
  </article>)}</div>
  {!gifts.length&&<p>Nenhum presente cadastrado ainda.</p>}
  <section className={styles.card}><h3>Adicionar presente</h3><ActionForm className={styles.form} action={saveGift} submitLabel="Adicionar à lista"><input type="hidden" name="event" value={event}/><GiftFields/></ActionForm></section>
 </>;
}

function GiftCard({gift,slug,invited,preview}:{gift:GiftDTO;slug:string;invited:boolean;preview:boolean}){
 const taken=gift.available<=0&&!gift.mine;
 return <article className={styles.giftCard} data-taken={taken||undefined}>
  <div className={styles.giftPhoto}>{gift.image?<img src={`/e/${slug}/imagem/${gift.image}${preview?'?preview=1':''}`} alt={gift.title} loading="lazy"/>:<span aria-hidden="true">🎁</span>}{gift.mine?<span className={styles.giftBadge}>Sua escolha</span>:taken&&<span className={styles.giftBadge}>Já escolhido</span>}</div>
  <div className={styles.giftBody}>
   <h3>{gift.title}</h3>
   {gift.description&&<p className={styles.giftText}>{gift.description}</p>}
   <div className={styles.giftMeta}>{money(gift.price)&&<span className={styles.giftPrice}>{money(gift.price)}</span>}{gift.quantity>1&&!taken&&<span>{gift.available} de {gift.quantity} disponíveis</span>}</div>
   {gift.store_url&&<a className={styles.giftStore} href={gift.store_url} target="_blank" rel="noopener noreferrer nofollow">Ver na loja · {store(gift.store_url)}<span aria-hidden="true"> ↗</span></a>}
   {!preview&&invited&&(gift.mine||!taken)&&<ActionForm className={styles.giftAction} action={reserveGift} submitLabel={gift.mine?'Desfazer minha escolha':'Vou dar este presente'} pendingLabel="Registrando…"><input type="hidden" name="slug" value={slug}/><input type="hidden" name="gift" value={gift.id}/><input type="hidden" name="reserve" value={gift.mine?'no':'yes'}/></ActionForm>}
  </div>
 </article>;
}

/** Guest-facing gallery inside the event site. */
export function GiftList({gifts,slug,preview=false}:{gifts:PublicGifts|null;slug:string;preview?:boolean}){
 if(!gifts)return <p>A lista de presentes estará disponível em breve.</p>;
 if(!gifts.items.length)return <p>Os anfitriões ainda estão montando a lista de presentes.</p>;
 return <>
  <p className={styles.giftIntro}>{gifts.invited||preview?'Escolha um presente e marque “Vou dar este presente”. Ele fica reservado para você e os outros convidados não o escolhem de novo. Os anfitriões não veem quem escolheu cada presente.':'Para escolher um presente, abra o link individual do convite que você recebeu.'}</p>
  <div className={styles.giftGrid}>{gifts.items.map(gift=><GiftCard key={gift.id} gift={gift} slug={slug} invited={gifts.invited} preview={preview}/>)}</div>
 </>;
}
