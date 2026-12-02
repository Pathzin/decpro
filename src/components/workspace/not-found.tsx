import { Brand } from "@/components/brand";
import Link from "next/link";
import { WorkspaceDocument } from "./frame";
export function WorkspaceNotFound() { return <WorkspaceDocument className="auth-shell"><section className="auth-card"><Brand size="auth" /><h1>Registro não encontrado</h1><p className="auth-description">Ele pode ter sido removido ou não estar disponível na sua empresa.</p><Link className="primary-button" href="/dashboard">Voltar ao dashboard</Link></section></WorkspaceDocument>; }
