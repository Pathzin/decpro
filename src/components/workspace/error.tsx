"use client";
import { Brand } from "@/components/brand";

import Link from "next/link";
import { WorkspaceDocument } from "./frame";
export function WorkspaceError({ reset }: { reset: () => void }) { return <WorkspaceDocument className="auth-shell"><section className="auth-card"><Brand size="auth" /><h1>Vamos tentar novamente</h1><p className="auth-description">Não foi possível carregar estes dados. Se for o primeiro acesso aos módulos, confira se a migration operacional foi aplicada.</p><button className="primary-button" onClick={reset}>Tentar novamente</button><p className="auth-switch"><Link href="/dashboard" className="auth-link">Voltar ao dashboard</Link></p></section></WorkspaceDocument>; }
