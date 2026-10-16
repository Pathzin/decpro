import { categoryName, type MarketplaceCategory } from "@/lib/marketplace/category-types";

export function ProfessionalCategoryField({ categories, selected = "" }: { categories: MarketplaceCategory[]; selected?: string }) {
  return <label>Qual é a sua área de atuação?
    <select name="category_id" required defaultValue={selected} disabled={!categories.length}>
      <option value="" disabled>Selecione sua categoria principal</option>
      {categories.filter(category => category.active).map(category => <option key={category.id} value={category.id}>{categoryName(category)}</option>)}
    </select>
    <small>Essa categoria será salva no seu perfil. Você poderá alterá-la no editor.</small>
    {!categories.length && <span role="alert">Nenhuma área de atuação disponível. Tente novamente mais tarde.</span>}
  </label>;
}
