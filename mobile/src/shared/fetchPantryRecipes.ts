import type { Ingredient, Recipe } from "./types";

// Mobile: the app calls the hosted website, so the API needs an absolute URL.
const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL ?? "https://scraps-one.vercel.app";

/** Same request the web Cook tab makes to /api/themealdb/recipes (TheMealDB, no Gemini). */
export async function fetchPantryRecipes(
  ingredients: Pick<Ingredient, "name" | "urgency" | "daysLeft">[],
  signal?: AbortSignal
): Promise<Recipe[]> {
  const res = await fetch(`${apiBaseUrl}/api/themealdb/recipes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ingredients: ingredients.map(({ name, urgency, daysLeft }) => ({ name, urgency, daysLeft })),
    }),
    signal,
  });
  const data = (await res.json()) as { recipes?: Recipe[]; error?: string };
  if (!res.ok) throw new Error(data.error ?? "Could not load recipes");
  return Array.isArray(data.recipes) ? data.recipes : [];
}
