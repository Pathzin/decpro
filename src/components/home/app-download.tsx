import Image from "next/image";
import QRCode from "qrcode";
import { siteOrigin } from "@/lib/public-data";
import { InstallActions } from "./install-actions";
import { PhoneAppScreen } from "./panel-showcase";
import s from "./home.module.css";

/* "Leve o Romam no celular": installs the web app (PWA, see manifest.ts and
   sw.js). No app store is involved, so nothing here links to one. */
export async function HomeApp() {
  const origin = siteOrigin();
  const qr = await QRCode.toDataURL(origin, { margin: 0, width: 320, errorCorrectionLevel: "M", color: { dark: "#2E3128", light: "#FFFFFF" } });
  return <section className={s.section} id="app" aria-labelledby="app-title">
    <div className={`${s.container} ${s.appDl}`}>
      <div className={s.appCopy}>
        <span className={s.ecoEyebrow}>App Romam</span>
        <h2 id="app-title" className={s.ecoTitle}>Leve o Romam <em>no seu celular.</em></h2>
        <p className={s.lead}>Instale o app gratuito e acompanhe orçamento, conversas e próximos passos de onde estiver. Sem loja de aplicativos: leva poucos segundos e não ocupa espaço.</p>
        <ul className={s.checks}><li>Abre direto da tela inicial, como qualquer app</li><li>Tela cheia, sem a barra do navegador</li><li>Seus dados sincronizados com o computador</li></ul>
        <InstallActions/>
        <div className={s.appQr}>
          {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
          <img src={qr} alt="Código QR para abrir o Romam no celular" width={96} height={96}/>
          <p><strong>Está no computador?</strong><small>Aponte a câmera do celular para o código e instale o app pelo navegador do telefone.</small></p>
        </div>
      </div>
      <div className={s.appVisual} aria-hidden="true" data-reveal-group>
        <div className={s.installPhone}><PhoneAppScreen/></div>
        <div className={`${s.appFloat} ${s.appFloatTop}`}>
          <span className={s.phoneSheetIcon}><Image src="/branding/logo-romam-monogram.png" alt="" width={434} height={287}/></span>
          <span><strong>Romam</strong><small>Adicionado à Tela de Início</small></span>
        </div>
        <div className={`${s.appFloat} ${s.appFloatBottom}`}>
          <span className={s.appFloatDot}/>
          <span><strong>Nova proposta</strong><small>Buffet · 14/09</small></span>
        </div>
      </div>
    </div>
  </section>;
}
