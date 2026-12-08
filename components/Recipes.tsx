"use client";
import React, { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Ingredient, Recipe } from "./types";
import { pressDark, pressOutline } from "./pressableStyles";
import { findUseSource, isExpiringIngredient } from "./recipeIngredientMeta";
import {
  activeFilterCount,
  CUISINE_OPTIONS,
  DIETARY_OPTIONS,
  DIFFICULTY_OPTIONS,
  EMPTY_FILTERS,
  filterAndRankRecipes,
  MATCH_OPTIONS,
  matchesSearch,
  missingItemsCount,
  TIME_OPTIONS,
  type RecipeFilters,
} from "./recipeFilters";
import { Segmented } from "./ui";

// Cook tab, matching the iPhone app: For you | Saved | Cooked, search, filters, and paging.

type View = "forYou" | "saved" | "cooked";

const PAGE_SIZE = 6;
// Saved and cooked keep the whole recipe, so they stay listed even after they stop matching the pantry.
const SAVED_KEY = "scraps.recipes.saved.v1";
const COOKED_KEY = "scraps.recipes.cooked.v1";
const CARD_TINTS = ["bg-stone-100", "bg-amber-50", "bg-orange-50", "bg-stone-50"];

function loadList(key: string): Recipe[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((r): r is Recipe => !!r && typeof r === "object" && typeof (r as Recipe).id === "string")
      : [];
  } catch {
    return [];
  }
}

/** A recipe list kept in this browser. Newest first; adding an existing recipe moves it to the top. */
function useStoredRecipeList(key: string) {
  // The Cook tab only renders in the browser (after sign-in or guest mode), so localStorage is available.
  const [list, setList] = useState<Recipe[]>(() => (typeof window === "undefined" ? [] : loadList(key)));
  const update = (next: Recipe[]) => {
    setList(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Not critical: the list just won't survive a reload.
    }
  };
  const ids = useMemo(() => new Set(list.map((r) => r.id)), [list]);
  return {
    list,
    ids,
    add: (recipe: Recipe) => update([recipe, ...list.filter((r) => r.id !== recipe.id)]),
    remove: (id: string) => update(list.filter((r) => r.id !== id)),
  };
}

export default function Recipes({
  pantryIngredients = [],
  ready = true,
}: {
  pantryIngredients: Ingredient[];
  /** False while the pantry is still loading, so recipes aren't fetched for an empty pantry. */
  ready?: boolean;
}) {
  const [view, setView] = useState<View>("forYou");
  // The last finished load, tagged with the pantry it was for, so a pantry change shows the spinner again.
  const [result, setResult] = useState<{ pantryKey: string; recipes: Recipe[]; error: string | null } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<RecipeFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const saved = useStoredRecipeList(SAVED_KEY);
  const cooked = useStoredRecipeList(COOKED_KEY);

  // Recipes depend only on which items are in the pantry and when they expire, so reload when that changes
  // (an item added, removed or re-dated), not on every count or price edit. Switching tabs doesn't reload.
  const pantryKey = useMemo(
    () => pantryIngredients.map((i) => `${i.name.trim().toLowerCase()}|${i.expiryDate}`).sort().join(","),
    [pantryIngredients],
  );
  useEffect(() => {
    if (!ready) return;
    const ac = new AbortController();
    fetch("/api/themealdb/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ingredients: pantryIngredients }),
      signal: ac.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load recipes");
        setResult({ pantryKey, recipes: data.recipes ?? [], error: null });
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        console.error("Failed to load recipes:", e);
        setResult({
          pantryKey,
          recipes: [],
          error: "Could not load recipes. Check your connection and reload the page.",
        });
      });
    return () => ac.abort();
    // pantryKey stands in for pantryIngredients (see above).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pantryKey]);

  const loading = !result || result.pantryKey !== pantryKey;
  const recipes = useMemo(() => (loading ? [] : result.recipes), [loading, result]);
  const fetchError = loading ? null : result.error;

  const q = searchQuery.trim().toLowerCase();
  const forYou = useMemo(
    // Cooked recipes leave "For you" and live under Cooked.
    () => filterAndRankRecipes(recipes, filters, searchQuery).filter((r) => !cooked.ids.has(r.id)),
    [recipes, filters, searchQuery, cooked.ids],
  );
  const shown =
    view === "forYou" ? forYou : (view === "saved" ? saved.list : cooked.list).filter((r) => matchesSearch(r, q));

  // Changing the view, search or filters starts the list from the top again.
  const resetPaging = () => setVisibleCount(PAGE_SIZE);
  const changeView = (next: View) => {
    setView(next);
    resetPaging();
  };
  const changeSearch = (next: string) => {
    setSearchQuery(next);
    resetPaging();
  };
  const changeFilters = (next: RecipeFilters) => {
    setFilters(next);
    resetPaging();
  };

  const toggleSaved = (recipe: Recipe) => (saved.ids.has(recipe.id) ? saved.remove(recipe.id) : saved.add(recipe));
  const toggleCooked = (recipe: Recipe) => (cooked.ids.has(recipe.id) ? cooked.remove(recipe.id) : cooked.add(recipe));

  const filterCount = activeFilterCount(filters);
  const showSpinner = view === "forYou" && (loading || !ready);

  const emptyMessage =
    view === "saved"
      ? q
        ? "No saved recipes match your search."
        : "Tap ♡ on a recipe to save it here."
      : view === "cooked"
        ? q
          ? "No cooked recipes match your search."
          : "Recipes you mark as cooked show up here."
        : fetchError
          ? fetchError
          : recipes.length === 0
            ? "No recipes matched your pantry yet. Try adding staples like chicken, tomato, onion or rice."
            : "No recipes match these filters. Try adjusting or clearing them.";

  return (
    <div className="flex flex-col gap-[22px] px-6 pt-3 pb-10">
      <h1 className="font-display text-[34px] leading-[1.1] tracking-[-0.01em] text-stone-900">Cook tonight.</h1>

      <Segmented
        label="Recipes"
        options={[
          { id: "forYou", label: "For you" },
          { id: "saved", label: saved.list.length ? `Saved · ${saved.list.length}` : "Saved" },
          { id: "cooked", label: "Cooked" },
        ]}
        value={view}
        onChange={changeView}
      />

      <div className="flex items-center gap-2.5 border-b border-stone-200 pb-2.5">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a8a29e" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="6" />
          <line x1="20" y1="20" x2="15.5" y2="15.5" />
        </svg>
        <input
          type="search"
          placeholder="Search recipes"
          value={searchQuery}
          onChange={(e) => changeSearch(e.target.value)}
          className="flex-1 h-[34px] bg-transparent text-[15px] text-stone-800 placeholder-stone-400 focus:outline-none"
        />
        {view === "forYou" && (
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            aria-label={filterCount ? `Filters, ${filterCount} active` : "Filters"}
            className={`h-[34px] px-3.5 rounded-full border text-[13px] font-medium ${
              filterCount ? `bg-stone-900 border-stone-900 text-white ${pressDark}` : `bg-white border-stone-300 text-stone-700 ${pressOutline}`
            }`}
          >
            Filters{filterCount ? ` · ${filterCount}` : ""}
          </button>
        )}
      </div>

      <div className="flex items-baseline justify-between -mb-1.5">
        <h2 className="font-display text-[20px] text-stone-900">
          {view === "forYou" ? "Recommended for you" : view === "saved" ? "Saved recipes" : "Cooked"}
        </h2>
        {!showSpinner && shown.length > 0 && (
          <span className="text-[12px] text-stone-400">
            {shown.length} {shown.length === 1 ? "recipe" : "recipes"}
          </span>
        )}
      </div>

      {showSpinner ? (
        <div className="flex flex-col items-center gap-3 py-10">
          <div className="w-7 h-7 border-2 border-stone-300 border-t-stone-900 rounded-full animate-spin" />
          <p className="text-[13px] text-stone-500">Loading recipes…</p>
        </div>
      ) : shown.length === 0 ? (
        <p className={`text-[14px] text-center py-8 ${view === "forYou" && fetchError ? "text-red-600" : "text-stone-500"}`}>
          {emptyMessage}
        </p>
      ) : (
        <div className="flex flex-col gap-7">
          {shown.slice(0, visibleCount).map((recipe, idx) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              tint={CARD_TINTS[idx % CARD_TINTS.length]}
              // Saved/cooked copies were stored earlier, so their pantry badges could be out of date.
              showPantryInfo={view === "forYou"}
              saved={saved.ids.has(recipe.id)}
              cooked={cooked.ids.has(recipe.id)}
              onOpen={() => setDetail(recipe)}
              onToggleSaved={() => toggleSaved(recipe)}
              onToggleCooked={() => toggleCooked(recipe)}
            />
          ))}
          {visibleCount < shown.length && (
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
              className={`h-12 rounded-full border border-stone-200 text-[13px] font-medium text-stone-600 hover:bg-stone-50 ${pressOutline}`}
            >
              Load more recipes
            </button>
          )}
        </div>
      )}

      {filtersOpen && (
        <RecipeFiltersSheet filters={filters} onChange={changeFilters} onClose={() => setFiltersOpen(false)} />
      )}
      {detail && <RecipeDetailSheet recipe={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

function RecipeCard({
  recipe,
  tint,
  showPantryInfo,
  saved,
  cooked,
  onOpen,
  onToggleSaved,
  onToggleCooked,
}: {
  recipe: Recipe;
  tint: string;
  showPantryInfo: boolean;
  saved: boolean;
  cooked: boolean;
  onOpen: () => void;
  onToggleSaved: () => void;
  onToggleCooked: () => void;
}) {
  const used = recipe.usesSources?.filter((u) => u.source === "yours").length ?? 0;
  const expiring = recipe.expiringIngredients.length;
  const missing = missingItemsCount(recipe.ingredientMatch);

  return (
    <div className="relative flex flex-col gap-3">
      <button type="button" onClick={onOpen} aria-label={`Open ${recipe.name}`} className="flex flex-col gap-3 text-left">
        <div className={`relative w-full h-[200px] rounded-3xl overflow-hidden flex items-center justify-center ${tint}`}>
          {recipe.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={recipe.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <span className="text-[64px]">{recipe.emoji}</span>
          )}
          {showPantryInfo && used > 0 && (
            <span className="absolute top-3 left-3 bg-white/90 rounded-full px-2.5 py-1 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-medium text-stone-800">Uses {used} of your items</span>
            </span>
          )}
        </div>

        <span className="block">
          <span className="block font-display text-[20px] leading-[25px] text-stone-900">{recipe.name}</span>
          <span className="block text-[12px] text-stone-500 mt-1">
            {recipe.cookTime} · {recipe.difficulty} · Saves ~${recipe.savingsEstimate}
          </span>
        </span>

        {showPantryInfo && (
          <span className="flex flex-wrap gap-1.5">
            {expiring > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                {expiring} expiring soon
              </span>
            )}
            <span className="rounded-full border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-stone-700">
              {missing === 0 ? "All in your pantry" : `Missing ${missing}${missing === 4 ? "+" : ""}`}
            </span>
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onToggleSaved}
        aria-label={saved ? "Remove from saved" : "Save recipe"}
        className={`absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-[17px] text-stone-900 ${pressOutline}`}
      >
        {saved ? "♥" : "♡"}
      </button>

      <button
        type="button"
        onClick={onToggleCooked}
        className={`h-12 rounded-full text-[13px] font-medium ${
          cooked ? `bg-white border border-stone-300 text-stone-900 ${pressOutline}` : `bg-stone-900 text-white ${pressDark}`
        }`}
      >
        {cooked ? "Undo cooked" : "Mark as cooked"}
      </button>
    </div>
  );
}

function Sheet({
  title,
  actionLabel,
  onClose,
  footer,
  children,
}: {
  title: string;
  actionLabel: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[125] flex items-end justify-center bg-stone-900/40">
      <button type="button" aria-label={`Close ${title}`} className="absolute inset-0 z-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm bg-white rounded-t-[28px] shadow-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between gap-3 px-6 pt-6 pb-3 border-b border-stone-100 flex-shrink-0">
          <h2 className="font-display text-[22px] leading-[28px] text-stone-900">{title}</h2>
          <button type="button" onClick={onClose} className={`text-[14px] font-semibold text-stone-900 rounded-lg px-2 py-1 ${pressOutline}`}>
            {actionLabel}
          </button>
        </div>
        <div className="overflow-y-auto px-6 pt-5 pb-8 flex flex-col gap-6">{children}</div>
        {footer}
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="text-[11px] uppercase tracking-[0.12em] text-stone-400 font-medium mb-2.5">{children}</h3>;
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-3.5 py-2 rounded-full border text-[13px] font-medium ${
        active ? `bg-stone-900 border-stone-900 text-white ${pressDark}` : `bg-white border-stone-300 text-stone-700 ${pressOutline}`
      }`}
    >
      {label}
    </button>
  );
}

/** Single-choice row: tapping the active chip clears it. */
function ChoiceRow<V extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: V; label: string }[];
  value: V | null;
  onChange: (next: V | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Chip key={o.id} label={o.label} active={value === o.id} onClick={() => onChange(value === o.id ? null : o.id)} />
      ))}
    </div>
  );
}

function RecipeFiltersSheet({
  filters,
  onChange,
  onClose,
}: {
  filters: RecipeFilters;
  onChange: (next: RecipeFilters) => void;
  onClose: () => void;
}) {
  const set = (changes: Partial<RecipeFilters>) => onChange({ ...filters, ...changes });
  const toggleDietary = (tag: (typeof DIETARY_OPTIONS)[number]) => {
    const dietary = new Set(filters.dietary);
    if (dietary.has(tag)) dietary.delete(tag);
    else dietary.add(tag);
    set({ dietary });
  };
  const count = activeFilterCount(filters);

  return (
    <Sheet
      title="Filters"
      actionLabel="Done"
      onClose={onClose}
      footer={
        <div className="border-t border-stone-100 px-6 pt-3 pb-8 flex flex-col gap-2.5">
          <button type="button" onClick={onClose} className={`h-12 rounded-full bg-stone-900 text-white text-[13px] font-medium ${pressDark}`}>
            Show recipes
          </button>
          {count > 0 && (
            <button
              type="button"
              onClick={() => onChange({ ...EMPTY_FILTERS, dietary: new Set() })}
              className={`py-2 text-[13px] font-medium text-stone-600 underline ${pressOutline}`}
            >
              Clear all filters
            </button>
          )}
        </div>
      }
    >
      <section>
        <SectionLabel>Dietary</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {DIETARY_OPTIONS.map((tag) => (
            <Chip key={tag} label={tag} active={filters.dietary.has(tag)} onClick={() => toggleDietary(tag)} />
          ))}
        </div>
      </section>
      <section>
        <SectionLabel>Cook time</SectionLabel>
        <ChoiceRow options={TIME_OPTIONS} value={filters.timeId} onChange={(timeId) => set({ timeId })} />
      </section>
      <section>
        <SectionLabel>Difficulty</SectionLabel>
        <ChoiceRow
          options={DIFFICULTY_OPTIONS.map((d) => ({ id: d, label: d }))}
          value={filters.difficulty}
          onChange={(difficulty) => set({ difficulty })}
        />
      </section>
      <section>
        <SectionLabel>Cuisine</SectionLabel>
        <ChoiceRow
          options={CUISINE_OPTIONS.map((c) => ({ id: c, label: c }))}
          value={filters.cuisine}
          onChange={(cuisine) => set({ cuisine })}
        />
      </section>
      <section>
        <SectionLabel>Ingredient match</SectionLabel>
        <ChoiceRow options={MATCH_OPTIONS} value={filters.match} onChange={(match) => set({ match })} />
      </section>
    </Sheet>
  );
}

function RecipeDetailSheet({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const wasteAmt = recipe.wasteSavings ?? recipe.savingsEstimate;
  const meta = `${recipe.cookTime} · ${recipe.difficulty} · Saves ~$${recipe.savingsEstimate}`;

  return (
    <Sheet title={recipe.name} actionLabel="Done" onClose={onClose}>
      {recipe.imageUrl ? (
        <div className="flex flex-col gap-3">
          <div className="rounded-[20px] overflow-hidden border border-stone-100 h-[220px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={recipe.imageUrl} alt="" className="w-full h-full object-cover" />
          </div>
          <p className="text-[12px] text-stone-500">{meta}</p>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <span className="text-[56px]">{recipe.emoji}</span>
          <p className="flex-1 text-[12px] text-stone-500">{meta}</p>
        </div>
      )}

      {recipe.youtubeUrl && (
        <a
          href={recipe.youtubeUrl}
          target="_blank"
          rel="noreferrer"
          className={`h-11 rounded-full border border-stone-300 flex items-center justify-center gap-2 text-[13px] font-medium text-stone-900 hover:bg-stone-50 ${pressOutline}`}
        >
          <span aria-hidden>▶</span> Watch video
        </a>
      )}

      <section>
        <SectionLabel>Ingredients</SectionLabel>
        <ul className="flex flex-col gap-3">
          {recipe.allIngredients.map((ing, idx) => {
            const expiring = isExpiringIngredient(recipe, ing);
            const source = findUseSource(recipe, ing);
            return (
              <li key={`${idx}-${ing}`} className="flex items-start gap-2.5">
                <span className={`w-1.5 h-1.5 rounded-full mt-[7px] shrink-0 ${expiring ? "bg-red-500" : "bg-stone-300"}`} />
                <span className="flex-1">
                  <span className="block text-[14px] font-medium text-stone-900">{ing}</span>
                  {source?.source === "yours" && <span className="block text-[11px] text-emerald-700 mt-0.5">In your pantry</span>}
                  {source?.source === "friend" && source.friendName && (
                    <span className="block text-[11px] text-stone-600 mt-0.5">{source.friendName} may have this.</span>
                  )}
                  {!source && expiring && (
                    <span className="block text-[11px] text-red-600 mt-0.5">Expiring soon, using this saves waste.</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        {(recipe.usesSources?.length ?? 0) > 0 && (
          <p className="text-[12px] text-stone-600 leading-[19px] mt-4">
            This recipe uses food you already have, about{" "}
            <span className="font-semibold text-stone-900 tabular-nums">${wasteAmt}</span> saved from waste when you cook it
            tonight.
          </p>
        )}
      </section>

      <section>
        <SectionLabel>Steps</SectionLabel>
        <ol className="flex flex-col gap-3.5">
          {recipe.steps.map((step, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="w-5 shrink-0 text-[13px] font-medium text-stone-400">{i + 1}.</span>
              <span className="flex-1 text-[13px] leading-[20px] text-stone-800">{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </Sheet>
  );
}
