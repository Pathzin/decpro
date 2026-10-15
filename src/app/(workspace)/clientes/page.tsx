import { ModulePage } from "@/components/workspace/module-page";
import type { Search } from "@/components/workspace/collection";
export default function Page({ searchParams }: { searchParams: Promise<Search> }) { return <ModulePage resource="clients" searchParams={searchParams} />; }
