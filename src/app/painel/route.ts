import { redirect } from "next/navigation";
import { getIdentity, getWorkspace, workspacePath } from "@/lib/auth";
import { accountType } from "@/lib/marketplace/account";

// "Meu painel" on public pages: sends each account to its own panel (same rules as login).
export async function GET() {
  const { user, supabase } = await getIdentity({ tolerateSessionFailure: true });
  if (!user) redirect("/entrar");
  const type = await accountType(supabase, user.id);
  redirect(type === "client" ? "/cliente" : type === "provider" ? "/profissional" : workspacePath((await getWorkspace()).organization));
}
