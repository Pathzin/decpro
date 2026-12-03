import { publicProviderThumbnail } from '@/lib/marketplace/demo';
import { ProviderPhoto } from "@/components/ui/provider-photo";
import Link from 'next/link';import type {PublicProvider} from '@/lib/growth/types';import styles from './growth.module.css';
/** The one public provider card: photo, company, category, city and a short description. */
export function PublicProviderCard({p,heading:Heading='h2'}:{p:PublicProvider;heading?:'h2'|'h3'}){return <article className={styles.providerCard}>
  <div className={styles.providerPhoto}><ProviderPhoto src={publicProviderThumbnail(p,p.cover||p.avatar)} name={p.company}/></div>
  <div className={styles.providerBody}>
    <p className={styles.providerMeta}>{p.category}{p.is_demo&&<span> · Perfil demonstrativo</span>}</p>
    <Heading className={styles.providerName}>{p.company}</Heading>
    <p className={styles.providerPlace}>{p.city}, {p.state}</p>
    {p.description&&<p className={styles.providerText}>{p.description}</p>}
    <Link href={`/p/${p.slug}`} prefetch={false} className={styles.providerLink} aria-label={`Ver perfil de ${p.company}`}>Ver perfil</Link>
  </div>
</article>;}
export {PublicProfileView} from "./public-profile-view";
