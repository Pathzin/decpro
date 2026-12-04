import styles from "@/components/growth/growth.module.css";

const shapes = ["4 / 5", "3 / 2", "1 / 1", "3 / 2", "4 / 5", "1 / 1"];
export default function Loading() {
  return <main className={styles.page} aria-busy="true" aria-label="Carregando perfil">
    <section className={styles.hero} aria-hidden="true"><span className="skeleton-bar" style={{ width: "40%" }}/><span className="skeleton-bar skeleton-title" style={{ margin: "1rem 0" }}/><span className="skeleton-bar skeleton-subtitle"/></section>
    <ul className={styles.feed} aria-hidden="true">{shapes.map((ratio, i) => <li key={i}><span className="skeleton-bar" style={{ height: "auto", aspectRatio: ratio, borderRadius: "var(--radius-lg)" }}/></li>)}</ul>
  </main>;
}
