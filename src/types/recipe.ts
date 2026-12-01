export type Ingredient = { id: string; name: string; amount: number; unit: string };
export type Recipe = {
  id: string;
  title: string;
  category: string;
  minutes: number;
  servings: number;
  imageUrl: string;
  sourceUrl: string;
  ingredients: Ingredient[];
  steps: string[];
  memo: string;
  favorite: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
};
export type RecipeInput = Omit<Recipe, "id" | "createdAt" | "updatedAt">;
export const emptyRecipe = (): RecipeInput => ({
  title: "", category: "반찬", minutes: 20, servings: 2, imageUrl: "",
  sourceUrl: "", ingredients: [{ id: crypto.randomUUID(), name: "", amount: 1, unit: "개" }],
  steps: [""], memo: "", favorite: false
});
export const categories = ["전체", "반찬", "국·찌개", "밥·면", "메인요리", "간식·디저트", "기타"];
export function niceAmount(value: number) {
  return Number.isFinite(value) ? String(Math.round(value * 100) / 100) : "-";
}
