import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { logout } from "@/app/auth/actions";

export function WorkspaceStatus({ blocked, organizationName }: { blocked?: boolean; organizationName: string }) {
  return <AuthShell title={blocked ? "Acesso bloqueado" : "Tudo pronto para começar"} description={blocked ? "O acesso da sua empresa está bloqueado. Entre em contato com a administração do DecPro." : "Sua empresa foi cadastrada e está aguardando a liberação da administração do DecPro."}>
    <p className="workspace-name">{organizationName}</p>
    <Link href="/dashboard" className="primary-button status-refresh">Verificar acesso</Link>
    <form action={logout} className="auth-switch"><button className="text-button">Sair da conta</button></form>
  </AuthShell>;
}
