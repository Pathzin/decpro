import Image from "next/image";
import QRCode from "qrcode";
import { siteOrigin } from "@/lib/public-data";
import { InstallActions } from "./install-actions";
import s from "./home.module.css";

/* "Leve o Romam no celular": installs the web app (PWA, see manifest.ts and
   sw.js). No app store is involved, so nothing here links to one. */
export async function HomeApp() {
  const origin = siteOrigin();
  const qr = await QRCode.toDataURL(origin, { margin: 0, width: 320, errorCorrectionLevel: "M", color: { dark: "#2E3128", light: "#FFFFFF" } });
  return <section className={s.section} id="app" aria-labelledby="app-title">
    <div className={`${s.container} ${s.appDl}`}>
      <div className={s.appCopy}>
        <h2 id="app-title" className={s.h2}>Leve o Romam no seu celular</h2>
        <p className={s.lead}>Instale o app gratuito e acompanhe orçamento, conversas e próximos passos de onde estiver. Sem loja de aplicativos: leva poucos segundos e não ocupa espaço.</p>
        <ul className={s.checks}><li>Abre direto da tela inicial, como qualquer app</li><li>Tela cheia, sem a barra do navegador</li><li>Seus dados sincronizados com o computador</li></ul>
        <InstallActions/>
      </div>
      <div className={s.appVisual} aria-hidden="true" data-reveal-group>
        <div className={s.appIcon}>
          <span><Image src="/branding/logo-romam-monogram.png" alt="" width={434} height={287}/></span>
          <small>Romam</small>
        </div>
        <div className={s.appQr}>
          {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
          <img src={qr} alt="" width={160} height={160}/>
          <small>Escaneie para abrir no celular</small>
        </div>
      </div>
    </div>
  </section>;
}
