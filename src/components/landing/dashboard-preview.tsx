import { Brand } from "@/components/brand";
import { StatCard, UpcomingEvents } from "@/components/dashboard";
import { Icon, type IconName } from "@/components/icon";
import styles from "@/app/landing.module.css";

const previewNavigation: { name: string; icon: IconName }[] = [
  { name: "Dashboard", icon: "dashboard" }, { name: "Eventos", icon: "events" },
  { name: "Clientes", icon: "clients" }, { name: "Acervo", icon: "inventory" },
  { name: "Fornecedores", icon: "suppliers" }, { name: "Orçamentos", icon: "quotes" },
  { name: "Financeiro", icon: "finance" }, { name: "Calendário", icon: "calendar" },
];

export function DashboardPreview() {
  return <figure className={styles.dashboardFigure}>
    <div className={styles.mockup}>
      <div className={styles.previewSidebar} aria-hidden="true"><span className={styles.previewBrand}><Brand size="compact" /></span><p>GESTÃO COM DELICADEZA</p><div className={styles.previewNavigation}>{previewNavigation.map((item, index) => <div className={index === 0 ? styles.previewActive : undefined} key={item.name}><Icon name={item.icon} /><span>{item.name}</span></div>)}</div><span className={styles.previewSettings}><Icon name="settings" />Configurações</span></div>
      <div className={styles.previewMain}><div className={styles.previewTopbar}><span>Atelier de Eventos</span><span className="avatar" aria-hidden="true">F</span></div><div className={styles.previewContent}><div className={styles.previewWelcome}><p className="eyebrow">DASHBOARD</p><h2>Bom dia, Fernanda<span>.</span></h2><p>Um olhar tranquilo para os seus próximos dias.</p></div><div className={`stats ${styles.previewStats}`}><StatCard label="Eventos ativos" value="08" icon="events" /><StatCard label="Pagamentos pendentes" value="03" icon="finance" /><StatCard label="Solicitações de fornecedores" value="02" icon="suppliers" /></div><UpcomingEvents /></div></div>
    </div>
    <figcaption className={styles.mockupCaption}>Um olhar tranquilo para o seu negócio. <span>Prévia ilustrativa do dashboard.</span></figcaption>
  </figure>;
}
