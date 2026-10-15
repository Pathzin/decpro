import { notFound, redirect } from "next/navigation";
import { clientIdentity, type Search } from "@/lib/marketplace/data";
import { loadCategories } from "@/lib/marketplace/categories";
import { categoryName, resolveCategory } from "@/lib/marketplace/category-types";
import { ProviderListing } from "@/components/marketplace/providers";
export default async function CategoryPage({params,searchParams}:{params:Promise<{categoria:string}>;searchParams:Promise<Search>}) {
  const {categoria}=await params, search=await searchParams;
  const {supabase}=await clientIdentity();
  const category=resolveCategory(await loadCategories(supabase),categoria);
  if(!category)notFound();
  const path=`/cliente/${category.slug}`;
  if(categoria!==category.slug) {
    const query=new URLSearchParams();
    for(const [key,value] of Object.entries(search)) if(typeof value==="string")query.set(key,value);
    redirect(`${path}${query.size?`?${query}`:""}`);
  }
  return <ProviderListing search={search} category={category.id} title={`${categoryName(category)} na sua região`} path={path}/>;
}
