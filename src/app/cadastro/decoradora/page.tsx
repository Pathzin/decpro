import { redirect } from "next/navigation";

// Provider signup lives on the supplier landing page; keep old links working.
export default function SignupPage() { redirect("/para-fornecedores/cadastro"); }
