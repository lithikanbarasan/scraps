import type { Recipe } from "../../components/types"; 

type RankableRecipe = Pick<Recipe, "name"| "usesSources">;

export function dedupeMealIds(
    ids: Array<string | null | undefined>
): string[]{
    return [...new Set(ids.filter((id): id is string => Boolean(id)))]
}

/**
 * Order candidate meal IDs by how many pantry items they matched, so recipes that use
 * several of your ingredients are looked up before ones that only share a common staple.
 * `idsPerItem[i]` holds every meal ID returned by the searches for pantry item i.
 * Ties keep first-seen order (pantry is sorted soonest-expiring first).
 */
export function rankCandidateIds(idsPerItem: string[][]): string[] {
    const hits = new Map<string, number>();
    for (const ids of idsPerItem) {
        for (const id of new Set(ids)) {
            hits.set(id, (hits.get(id) ?? 0) + 1);
        }
    }
    // Map iteration order is insertion order, so the stable sort keeps first-seen order on ties.
    return [...hits.keys()].sort((a, b) => hits.get(b)! - hits.get(a)!);
}

export function pantryMatchCount(recipe: RankableRecipe): number {
    return (
        recipe.usesSources?.filter((source) => source.source === "yours").length ?? 0 
    )
}

export function rankByPantryCoverage<T extends RankableRecipe>(
    recipes: T[]
): T[] {
    return [...recipes].sort((a,b) => {
        const matchDifference = pantryMatchCount(b) - pantryMatchCount(a);

        if (matchDifference != 0) {
            return matchDifference; 
        }

        return a.name.localeCompare(b.name);
    });
}