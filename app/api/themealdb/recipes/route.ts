import { NextResponse } from "next/server";
import type { Ingredient, Recipe } from "@/components/types";
import {
  filterByIngredient,
  ingredientFilterQueries,
  lookupMeal,
  mealToRecipe,
  type PantryLite,
} from "@/lib/themealdb/mapMeal";
import {
  rankByPantryCoverage,
  rankCandidateIds,
} from "@/lib/themealdb/recipePipeline";

export const runtime = "nodejs";

const MAX_LOOKUPS = 40;
const MAX_FILTER_QUERIES = 20;
/** How many TheMealDB requests run at once; small to stay polite to the free API. */
const BATCH_SIZE = 6;

/** Run `fn` over `items` a batch at a time, keeping results in input order. */
async function mapInBatches<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }
  return results;
}

/** Build recipe list from TheMealDB: baseline `search.php?f=a` plus meals that use pantry ingredients. */
export async function POST(req: Request) {
  try {
    const body = await req.json();

    const ingredients = (body.ingredients ?? []) as Pick<
      Ingredient,
      "name" | "urgency" | "daysLeft"
    >[];

    // Expired items are probably gone, so they don't steer recipe suggestions.
    // (They still show as "Expired" in the pantry.) Duplicate names are searched once.
    const seenNames = new Set<string>();
    const pantry: PantryLite[] = ingredients
      .filter((i) => !(typeof i.daysLeft === "number" && i.daysLeft < 0))
      .filter((i) => {
        const key = i.name.trim().toLowerCase();
        if (!key || seenNames.has(key)) return false;
        seenNames.add(key);
        return true;
      })
      .map((i) => ({
        name: i.name,
        urgency: i.urgency,
        daysLeft: i.daysLeft,
      }));

    // Pick searches round-robin across the pantry (each item's main name first, then its
    // variants), so one common ingredient can't use up every search.
    const queriesPerItem = pantry.map((p) => ingredientFilterQueries(p.name));
    const searches: { itemIndex: number; query: string }[] = [];
    const tried = new Set<string>();
    for (let round = 0; searches.length < MAX_FILTER_QUERIES; round++) {
      let addedThisRound = false;
      queriesPerItem.forEach((queries, itemIndex) => {
        const query = queries[round];
        if (!query || searches.length >= MAX_FILTER_QUERIES) return;
        addedThisRound = true;
        const key = query.toLowerCase();
        if (tried.has(key)) return;
        tried.add(key);
        searches.push({ itemIndex, query });
      });
      if (!addedThisRound) break;
    }

    // Run the searches a few at a time and remember which pantry item found each meal.
    const idsPerItem: string[][] = pantry.map(() => []);
    await mapInBatches(searches, BATCH_SIZE, async ({ itemIndex, query }) => {
      try {
        idsPerItem[itemIndex].push(...(await filterByIngredient(query)));
      } catch {
        // TheMealDB may not recognize every ingredient name.
      }
    });

    // Look up the meals that matched the most pantry items first.
    const ids = rankCandidateIds(idsPerItem).slice(0, MAX_LOOKUPS + 20);
    const looked = await mapInBatches(ids, BATCH_SIZE, (id) => lookupMeal(id).catch(() => null));
    const meals = looked
      .filter((meal): meal is NonNullable<typeof meal> => meal !== null)
      .slice(0, MAX_LOOKUPS);

    let recipes: Recipe[] = meals.map((meal) =>
      mealToRecipe(meal, pantry)
    );

    // If the user has pantry items, prefer recipes that
    // actually use at least one of those ingredients.
    const hasPantry = pantry.length > 0;

    if (hasPantry) {
      const withMatch = recipes.filter(
        (recipe) =>
          (recipe.usesSources?.filter(
            (source) => source.source === "yours"
          ).length ?? 0) > 0
      );

      if (withMatch.length > 0) {
        recipes = withMatch;
      }
    }

    // Rank recipes by how many of the user's pantry ingredients
    // they use. Recipe name is used as a tie breaker.
    recipes = rankByPantryCoverage(recipes);

    return NextResponse.json({ recipes });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        error: "Failed to load recipes",
        recipes: [] as Recipe[],
      },
      { status: 500 }
    );
  }
}