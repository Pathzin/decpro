import Image from "next/image";

/* DecPro mark: the DP monogram, with the DECPRO wordmark beside it where
   there is room (header, sidebar). The sidebar sits on a black surface, so it
   uses the white artwork. `mono` is kept for compatibility; every size now
   renders the monochrome identity. */
export function Brand({ size = "header", priority = false }: { size?: "header" | "sidebar" | "auth" | "compact"; priority?: boolean; mono?: boolean }) {
  const onDark = size === "sidebar";
  const withWord = size === "header" || size === "sidebar";
  return <span className={`brand-image brand-image-${size} brand-image-mono`}>
    <Image src={onDark ? "/branding/decpro-monogram-white.png" : "/branding/decpro-monogram.png"} alt={withWord ? "" : "DecPro"} width={499} height={467} sizes="64px" priority={priority} className="brand-mark"/>
    {withWord && <Image src={onDark ? "/branding/decpro-wordmark-white.png" : "/branding/decpro-wordmark.png"} alt="DecPro" width={922} height={152} sizes="160px" priority={priority} className="brand-word"/>}
  </span>;
}
