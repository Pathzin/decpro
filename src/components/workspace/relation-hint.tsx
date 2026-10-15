import Link from "next/link";
import { definitions, type Resource } from "@/lib/workspace/catalog";
export function RelationHint({ resource }: { resource: Resource }) { return <p className="subtle-note">Ainda não há {definitions[resource].title.toLocaleLowerCase("pt-BR")} cadastrados. <Link className="auth-link" href={definitions[resource].route}>Adicionar {definitions[resource].singular} →</Link></p>; }
