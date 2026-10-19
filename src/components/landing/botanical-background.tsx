import s from "./botanical-background.module.css";

type Placement = "ecosystem" | "featured" | "how" | "why" | "clients" | "closing";

// This layer belongs inside a landing section's isolated stacking context.
// Its edge/spacing masks protect content without clipping the content itself.
export function LandingBotanicalBackground({ placement }: { placement: Placement }) {
  const paired = placement === "featured" || placement === "closing";
  return <span aria-hidden="true" data-landing-botanical={placement} className={`${s.layer} ${s[placement]}`}>
    <span className={s.branch}/>
    {paired && <span className={s.branch}/>}
  </span>;
}
