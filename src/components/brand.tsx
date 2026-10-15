import Image from "next/image";
export function Brand({ size = "header", priority = false }: { size?: "header" | "sidebar" | "auth" | "compact"; priority?: boolean }) {
  return <span className={`brand-image brand-image-${size}`}><Image src="/branding/decpro-logo.png" alt="DecPro" width={1316} height={1195} sizes={size === "auth" ? "180px" : "140px"} priority={priority} /></span>;
}
