# Shared with the web app

These files are copies of the web app's versions. Keep them in sync until both apps share one package:

| Mobile                    | Web                            |
| ------------------------- | ------------------------------ |
| `types.ts`                | `components/types.ts`          |
| `ingredientUtils.ts`      | `components/ingredientUtils.ts` |
| `pantryItems.ts`          | `lib/pantryItems.ts` (import paths adjusted) |
| `fetchDetectedIngredients.ts` | `components/fetchDetectedIngredients.ts` (calls the hosted API URL and sends the user's token) |
| `recipeIngredientMeta.ts` | `components/recipeIngredientMeta.ts` |
| `fetchPantryRecipes.ts`   | the `/api/themealdb/recipes` request inside `components/Recipes.tsx` |
