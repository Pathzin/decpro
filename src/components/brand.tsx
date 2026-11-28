import Image from "next/image";

/* Romam mark: the R monogram (green stroke and star), with the ROMA wordmark
   beside it where there is room (header, sidebar). The sidebar sits on a dark
   surface, so it uses the ivory artwork. `mono` is kept for compatibility. */
export function Brand({ size = "header", priority = false }: { size?: "header" | "sidebar" | "auth" | "compact"; priority?: boolean; mono?: boolean }) {
  const onDark = size === "sidebar";
  const withWord = size === "header" || size === "sidebar";
  return <span className={`brand-image brand-image-${size} brand-image-mono`}>
    <Image src={onDark ? "/branding/roma-monogram-white.png" : "/branding/roma-monogram.png"} alt={withWord ? "" : "Romam"} width={434} height={286} sizes="64px" priority={priority} className="brand-mark"/>
    {withWord && <Image src={onDark ? "/branding/roma-wordmark-white.png" : "/branding/roma-wordmark.png"} alt="Romam" width={974} height={200} sizes="160px" priority={priority} className="brand-word"/>}
  </span>;
}
