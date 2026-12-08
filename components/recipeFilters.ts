import type { CuisineTag, DietaryTag, IngredientMatchKind, Recipe } from "./types";

// Same options and ranking as the iPhone app (mobile/src/lib/recipeFilters.ts). Keep the two in sync.

export const DIETARY_OPTIONS: DietaryTag[] = ["Vegetarian", "Vegan", "High Protein", "Gluten Free", "Dairy Free"];

export const TIME_OPTIONS = [
  { id: "under15", label: "Under 15 min", maxMin: 15 },
  { id: "under30", label: "Under 30 min", maxMin: 30 },
  { id: "under60", label: "Under 1 hour", maxMin: 60 },
] as const;

export type TimeId = (typeof TIME_OPTIONS)[number]["id"];

export const CUISINE_OPTIONS: CuisineTag[] = ["Italian", "Mexican", "Asian", "American", "Mediterranean", "Indian"];

export const DIFFICULTY_OPTIONS: Recipe["difficulty"][] = ["Easy", "Medium", "Hard"];

export const MATCH_OPTIONS: { id: IngredientMatchKind; label: string }[] = [
  { id: "pantry_only", label: "Uses only pantry items" },
  { id: "missing_1", label: "Missing 1 ingredient" },
  { id: "missing_2", label: "Missing 2 ingredients" },
  { id: "missing_3", label: "Missing 3 ingredients" },
  { id: "missing_4_plus", label: "Missing 4+ ingredients" },
];

export type RecipeFilters = {
  dietary: Set<DietaryTag>;
  timeId: TimeId | null;
  difficulty: Recipe["difficulty"] | null;
  cuisine: CuisineTag | null;
  match: IngredientMatchKind | null;
};

export const EMPTY_FILTERS: RecipeFilters = {
  dietary: new Set(),
  timeId: null,
  difficulty: null,
  cuisine: null,
  match: null,
};

export function activeFilterCount(f: RecipeFilters): number {
  return f.dietary.size + (f.timeId ? 1 : 0) + (f.difficulty ? 1 : 0) + (f.cuisine ? 1 : 0) + (f.match ? 1 : 0);
}

export function missingItemsCount(match: IngredientMatchKind): number {
  if (match === "pantry_only") return 0;
  if (match === "missing_1") return 1;
  if (match === "missing_2") return 2;
  if (match === "missing_3") return 3;
  return 4;
}

function passesFilters(r: Recipe, f: RecipeFilters): boolean {
  if (f.dietary.size > 0 && !r.dietaryTags.some((t) => f.dietary.has(t))) return false;
  if (f.timeId) {
    const opt = TIME_OPTIONS.find((o) => o.id === f.timeId);
    if (opt && r.cookTimeMinutes > opt.maxMin) return false;
  }
  if (f.difficulty && r.difficulty !== f.difficulty) return false;
  if (f.cuisine && r.cuisine !== f.cuisine) return false;
  if (f.match && r.ingredientMatch !== f.match) return false;
  return true;
}

const pantryCoverageScore = (r: Recipe) => r.usesSources?.filter((u) => u.source === "yours").length ?? 0;

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export const matchesSearch = (r: Recipe, q: string) =>
  !q || r.name.toLowerCase().includes(q) || r.allIngredients.some((i) => i.toLowerCase().includes(q));

/** Filter, search and rank recipes: more of your pantry first, then more expiring food, then fewer missing. */
export function filterAndRankRecipes(recipes: Recipe[], filters: RecipeFilters, searchQuery: string): Recipe[] {
  const q = searchQuery.trim().toLowerCase();
  return recipes
    .filter((r) => passesFilters(r, filters))
    .filter((r) => matchesSearch(r, q))
    .sort((a, b) => {
      const coverage = pantryCoverageScore(b) - pantryCoverageScore(a);
      if (coverage !== 0) return coverage;
      const urgent = b.expiringIngredients.length - a.expiringIngredients.length;
      if (urgent !== 0) return urgent;
      const missing = missingItemsCount(a.ingredientMatch) - missingItemsCount(b.ingredientMatch);
      if (missing !== 0) return missing;
      return hash(a.id) - hash(b.id);
    });
}
