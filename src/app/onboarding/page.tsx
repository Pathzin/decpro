import {SessionBoundary} from "@/components/session-boundary";
import { requireWorkspacePage } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm } from "@/components/action-form";
import { createOrganization, logout } from "@/app/auth/actions";
import { OrganizationFields } from "@/components/organization-fields";
import { loadLandingCatalog } from "@/components/landing/catalog-data";
import { ProfessionalCategoryField } from "@/components/professional-category-field";

export default async function OnboardingPage() {
  const workspace = await requireWorkspacePage("/onboarding");
  const categories = await loadLandingCatalog();
  return <SessionBoundary key={workspace.user.id} userId={workspace.user.id}><AuthShell title="Seu espaço, sua identidade" description="Complete os dados da sua empresa para solicitar a liberação de acesso.">
    <ActionForm action={createOrganization} submitLabel="Cadastrar empresa"><ProfessionalCategoryField categories={categories} selected={workspace.user.user_metadata?.provider_category_id || ""}/><OrganizationFields /></ActionForm>
    <form action={logout} className="auth-switch"><button className="text-button">Sair da conta</button></form>
  </AuthShell></SessionBoundary>;
}
