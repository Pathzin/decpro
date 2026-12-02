import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { Arrow } from "./icons";
import s from "./home.module.css";

/* Product demonstration of the client panel. The figures are sample values
   inside the illustrated interface (aria-hidden); they are not claims about
   Romam's business. */

/* ================= Panel showcase (desktop + phone) ================= */
const panelNav = ["Início", "Conversas", "Planejamento", "Gastos", "Favoritos", "Site do evento", "Orçamentos"];
const panelTiles = [["Orçamento total", "R$ 45.000"], ["Contratado", "R$ 28.400"], ["Pago", "R$ 12.600"], ["A pagar", "R$ 15.800"], ["Restante", "R$ 16.600"]] as const;
const panelSteps = [["Confirmar o cardápio com o buffet", "12/05"], ["Enviar o site aos convidados", "18/05"], ["Definir a disposição das mesas", "02/06"]] as const;

/* Client panel as seen on the phone; also used by the app install section. */
export function PhoneAppScreen() {
  return <div className={s.phoneScreen}>
    <div className={s.phoneTop}><Image src="/branding/logo-romam-monogram.png" alt="" width={434} height={287}/><span>Menu</span></div>
    <p className={s.appHello}>Olá, Mariana</p>
    <div className={s.appEvent}><div><small>Seu evento</small><strong>Casamento · 14/09</strong></div></div>
    <div className={s.phoneTile}><small>Orçamento restante</small><strong>R$ 16.600</strong><div className={s.appProgress}><i style={{ "--p": .63 } as CSSProperties}/></div></div>
    <div className={s.appCard}><b>Próximos passos</b>{panelSteps.slice(0, 2).map(([task, date]) => <p key={task}><span>{task}</span><em>{date}</em></p>)}</div>
    <div className={s.phoneTabs}><span data-active>Início</span><span>Plano</span><span>Propostas</span><span>Mais</span></div>
  </div>;
}

export function HomePanel() {
  return <section className={s.section} id="painel" aria-labelledby="panel-title">
    <div className={s.container}>
      <header className={s.panelHead}>
        <div className={s.panelHeadCopy}>
          <p className={s.panelBadge}>Painel do cliente · gratuito</p>
          <h2 id="panel-title" className={s.panelTitle}>Seu evento inteiro, <em>em um só painel</em>.</h2>
        </div>
        <div className={s.panelHeadSide}>
          <p>Veja quanto já gastou, quem já foi contratado e o que fazer agora. Orçamento, fornecedores, convidados e próximos passos sempre à mão, no computador e no celular.</p>
          <ul className={s.panelPerks}>{["Orçamento em tempo real", "Fornecedores contratados", "Lista de convidados", "Próximos passos"].map(item => <li key={item}>{item}</li>)}</ul>
          <div className={s.panelActions}><Link href="/cadastro/cliente" className={`${s.button} ${s.buttonLight}`}>Criar meu painel grátis<Arrow/></Link><Link href="/como-funciona" className={s.link}>Ver como funciona<Arrow/></Link></div>
        </div>
      </header>
      <div className={s.panelStage} data-reveal-group role="img" aria-label="Painel do Romam no computador e no celular, com orçamento do evento, fornecedores contratados e próximos passos">
        <div className={s.laptop} aria-hidden="true">
          <div className={s.browserBar}><i/><i/><i/><span>romam.com.br/cliente</span></div>
          <div className={s.app}>
            <aside className={s.appSide}>
              <Image src="/branding/logo-romam-lockup-white.png" alt="" width={1104} height={267} className={s.appLogo}/>
              {panelNav.map((item, index) => <span key={item} data-active={index === 0 || undefined}>{item}</span>)}
            </aside>
            <div className={s.appMain}>
              <div className={s.appTop}><span>Assis · SP</span><b>M</b></div>
              <p className={s.appHello}>Seu próximo capítulo, Mariana</p>
              <div className={s.appEvent}><div><small>Seu evento</small><strong>Casamento Mariana &amp; Rafael</strong></div><div><small>Data</small><strong>14/09/2026</strong></div><div><small>Convidados</small><strong>180</strong></div></div>
              <div className={s.appTiles}>{panelTiles.map(([label, value], index) => <div key={label} data-tone={index === 0 ? "dark" : index === 2 ? "soft" : undefined}><small>{label}</small><strong>{value}</strong></div>)}</div>
              <div className={s.appColumns}>
                <div className={s.appCard}><b>Próximos passos</b>{panelSteps.map(([task, date]) => <p key={task}><span>{task}</span><em>{date}</em></p>)}</div>
                <div className={s.appCard}><b>Planejamento</b><div className={s.appProgress}><i style={{ "--p": .64 } as CSSProperties}/></div><p><span>64% concluído</span><em>126 dias</em></p><p><span>Fornecedores contratados</span><em>5 de 8</em></p></div>
              </div>
            </div>
          </div>
        </div>
        <div className={s.phone} aria-hidden="true">
          <PhoneAppScreen/>
        </div>
      </div>
    </div>
  </section>;
}
