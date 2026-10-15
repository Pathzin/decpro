import { adminIdentity } from "@/lib/admin-data";
import { AdminHeading } from "@/components/admin/admin-collection";
import { CategoryEditor } from "@/components/marketplace/category-editor";
import { loadCategories } from "@/lib/marketplace/categories";
import { categoryName } from "@/lib/marketplace/category-types";
import s from "@/components/admin/admin.module.css";
export default async function AdminCategories(){const {supabase}=await adminIdentity();const categories=await loadCategories(supabase,true);return <><AdminHeading title="Categorias" description="Nome, endereço, ícone e destaques para todo o marketplace."/><section className={s.card}><details><summary>Adicionar categoria</summary><CategoryEditor/></details></section>{categories.map(category=><section className={s.card} key={category.id}><h2>{categoryName(category)}</h2><p>/{category.slug} · {category.active?"Ativa":"Inativa"}{category.is_featured?" · Em destaque":""}</p><details><summary>Editar categoria</summary><CategoryEditor category={category}/></details></section>)}</>;}
