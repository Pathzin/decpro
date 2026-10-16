/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import type { PublicProvider } from '@/lib/growth/types';
import { demoNotice, publicProviderImage } from '@/lib/marketplace/demo';
import s from './growth.module.css';

export function DemoProfile({ provider: p }: { provider: PublicProvider }) {
  return <main className={s.page}><header className={s.header}><Link href="/">DecPro</Link><Link href="/cliente/explorar">Explorar profissionais</Link></header><section className={s.hero}><p>Perfil demonstrativo</p><h1>{p.company}</h1><p>{p.category} · {p.city}, {p.state}</p>{p.cover && <img className={s.image} src={publicProviderImage(p, p.cover)!} alt={`Imagem ilustrativa de ${p.category}`}/>}</section><section className={s.card}><h2>Sobre</h2><p>{demoNotice}</p><p>{p.description}</p><p>{p.presentation?.team_about}</p><h2>Serviços apresentados</h2><ul>{p.services?.map(service => <li key={service}>{service}</li>)}</ul><h2>Região de atendimento ilustrativa</h2><p>{p.areas?.map(a => `${a.city} - ${a.state}`).join(' · ')}</p><p>Sem avaliações. Disponibilidade não informada.</p><details><summary>Conversar ou solicitar orçamento</summary><p role="status">{demoNotice} Para contratar, escolha um profissional real no marketplace.</p></details></section><h2>Portfólio ilustrativo</h2><div className={s.grid}>{p.portfolio?.map((image, i) => <figure key={i} className={s.card}><img className={s.image} src={publicProviderImage(p, image.image)!} alt={image.caption || 'Imagem ilustrativa'} loading="lazy"/><figcaption>{image.caption}</figcaption></figure>)}</div></main>;
}
