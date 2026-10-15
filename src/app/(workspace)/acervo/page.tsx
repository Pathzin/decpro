import Link from "next/link";
import { ModulePage } from "@/components/workspace/module-page";
import type { Search } from "@/components/workspace/collection";
export default function Page({ searchParams }: { searchParams: Promise<Search> }) { return <><Link className="outline-button" href="/acervo/operacao">Acervo avançado · QR · Danos · Etiquetas →</Link><ModulePage resource="inventory_items" searchParams={searchParams} /></>; }
