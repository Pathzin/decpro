import Image from "next/image";

/* Romam mark: the R monogram (gold stroke and star), with the ROMAM wordmark
   beside it where there is room (header, sidebar). The sidebar sits on a dark
   surface, so it uses the ivory artwork. `mono` is kept for compatibility. */
export function Brand({ size = "header", priority = false }: { size?: "header" | "sidebar" | "auth" | "compact"; priority?: boolean; mono?: boolean }) {
  const onDark = size === "sidebar";
  const withWord = size === "header" || size === "sidebar";
  return <span className={`brand-image brand-image-${size} brand-image-mono`}>
    <Image src={onDark ? "/branding/romam-monogram-white.png" : "/branding/romam-monogram.png"} alt={withWord ? "" : "Romam"} width={458} height={359} sizes="64px" priority={priority} className="brand-mark"/>
    {withWord && <Image src={onDark ? "/branding/romam-wordmark-white.png" : "/branding/romam-wordmark.png"} alt="Romam" width={1153} height={223} sizes="160px" priority={priority} className="brand-word"/>}
  </span>;
}
