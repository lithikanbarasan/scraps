import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';

import { usePantry } from '@/lib/pantry';
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filterAndRankRecipes,
  missingItemsCount,
  type RecipeFilters,
} from '@/lib/recipeFilters';
import { fetchPantryRecipes } from '@/shared/fetchPantryRecipes';
import type { Recipe } from '@/shared/types';

import { RecipeDetailSheet, RecipeFiltersSheet } from './RecipeSheets';
import { ScreenHeader, Segmented, T } from './ui';

type View_ = 'forYou' | 'saved' | 'cooked';

const PAGE_SIZE = 6;
// Saved and cooked keep the whole recipe, so they stay listed even after they stop matching the pantry.
const SAVED_KEY = 'scraps.recipes.saved.v1';
const COOKED_KEY = 'scraps.recipes.cooked.v1';
const CARD_TINTS = ['#f5f5f4', '#fffbeb', '#fff7ed', '#fafaf9'];

function loadList(key: string): Recipe[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((r): r is Recipe => !!r && typeof r === 'object' && typeof (r as Recipe).id === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveList(key: string, list: Recipe[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Not critical: the list just won't survive a restart.
  }
}

/** Newest first; adding an existing recipe moves it to the top. */
function useStoredRecipeList(key: string) {
  const [list, setList] = useState<Recipe[]>(() => loadList(key));
  const update = (next: Recipe[]) => {
    setList(next);
    saveList(key, next);
  };
  const ids = useMemo(() => new Set(list.map((r) => r.id)), [list]);
  return {
    list,
    ids,
    add: (recipe: Recipe) => update([recipe, ...list.filter((r) => r.id !== recipe.id)]),
    remove: (id: string) => update(list.filter((r) => r.id !== id)),
  };
}

const matchesSearch = (r: Recipe, q: string) =>
  !q || r.name.toLowerCase().includes(q) || r.allIngredients.some((i) => i.toLowerCase().includes(q));

export default function RecipesScreen() {
  const { items, loading: pantryLoading } = usePantry();
  const [view, setView] = useState<View_>('forYou');
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<RecipeFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const saved = useStoredRecipeList(SAVED_KEY);
  const cooked = useStoredRecipeList(COOKED_KEY);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setFetchError(null);
    try {
      setRecipes(await fetchPantryRecipes(itemsRef.current, controller.signal));
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error('Failed to load recipes:', error);
      setFetchError('Could not load recipes. Check your connection and pull down to try again.');
      setRecipes([]);
    }
  }, []);

  // Like the website, load once (after the pantry is ready); pull down to refresh with the latest pantry.
  useEffect(() => {
    if (pantryLoading) return;
    setLoading(true);
    void load().finally(() => setLoading(false));
    return () => abortRef.current?.abort();
  }, [pantryLoading, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const q = searchQuery.trim().toLowerCase();
  const forYou = useMemo(
    // Cooked recipes leave "For you" and live under Cooked.
    () => filterAndRankRecipes(recipes, filters, searchQuery).filter((r) => !cooked.ids.has(r.id)),
    [recipes, filters, searchQuery, cooked.ids],
  );
  const shown = view === 'forYou' ? forYou : (view === 'saved' ? saved.list : cooked.list).filter((r) => matchesSearch(r, q));

  useEffect(() => setVisibleCount(PAGE_SIZE), [filters, searchQuery, view]);

  const toggleSaved = (recipe: Recipe) => (saved.ids.has(recipe.id) ? saved.remove(recipe.id) : saved.add(recipe));
  const toggleCooked = (recipe: Recipe) => (cooked.ids.has(recipe.id) ? cooked.remove(recipe.id) : cooked.add(recipe));

  const filterCount = activeFilterCount(filters);
  const showSpinner = view === 'forYou' && (loading || pantryLoading) && !refreshing;

  const emptyMessage =
    view === 'saved'
      ? q
        ? 'No saved recipes match your search.'
        : 'Tap ♡ on a recipe to save it here.'
      : view === 'cooked'
        ? q
          ? 'No cooked recipes match your search.'
          : 'Recipes you mark as cooked show up here.'
        : fetchError
          ? fetchError
          : recipes.length === 0
            ? 'No recipes matched your pantry yet. Try adding staples like chicken, tomato, onion or rice.'
            : 'No recipes match these filters. Try adjusting or clearing them.';

  return (
    <>
      <ScrollView
        className="flex-1 bg-white"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          view === 'forYou' ? <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} /> : undefined
        }
      >
        <ScreenHeader />
        <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 40, gap: 22 }}>
          <T weight="display" className="text-[34px] leading-[38px] tracking-[-0.3px]">
            Cook tonight.
          </T>

          <Segmented
            options={[
              { id: 'forYou', label: 'For you' },
              { id: 'saved', label: saved.list.length ? `Saved · ${saved.list.length}` : 'Saved' },
              { id: 'cooked', label: 'Cooked' },
            ]}
            value={view}
            onChange={setView}
          />

          <View className="flex-row items-center border-b border-stone-200" style={{ gap: 10, paddingBottom: 10 }}>
            <T className="text-[16px] text-stone-400">⌕</T>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search recipes"
              placeholderTextColorClassName="accent-stone-400"
              returnKeyType="search"
              clearButtonMode="while-editing"
              autoCorrect={false}
              className="flex-1 text-[15px] text-stone-800 font-sans"
              style={{ height: 34 }}
            />
            {view === 'forYou' && (
              <Pressable
                onPress={() => setFiltersOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={filterCount ? `Filters, ${filterCount} active` : 'Filters'}
                className={`flex-row items-center rounded-full border active:opacity-70 ${
                  filterCount ? 'bg-stone-900 border-stone-900' : 'bg-white border-stone-300'
                }`}
                style={{ paddingHorizontal: 14, height: 34 }}
              >
                <T weight="medium" className={`text-[13px] ${filterCount ? 'text-white' : 'text-stone-700'}`}>
                  Filters{filterCount ? ` · ${filterCount}` : ''}
                </T>
              </Pressable>
            )}
          </View>

          <View className="flex-row items-baseline justify-between" style={{ marginBottom: -6 }}>
            <T weight="display" className="text-[20px]">
              {view === 'forYou' ? 'Recommended for you' : view === 'saved' ? 'Saved recipes' : 'Cooked'}
            </T>
            {!showSpinner && shown.length > 0 && (
              <T className="text-[12px] text-stone-400">
                {shown.length} {shown.length === 1 ? 'recipe' : 'recipes'}
              </T>
            )}
          </View>

          {showSpinner ? (
            <View className="items-center" style={{ paddingVertical: 40, gap: 12 }}>
              <ActivityIndicator color="#1c1917" />
              <T className="text-[13px] text-stone-500">Loading recipes…</T>
            </View>
          ) : shown.length === 0 ? (
            <T
              className={`text-[14px] text-center ${view === 'forYou' && fetchError ? 'text-red-600' : 'text-stone-500'}`}
              style={{ paddingVertical: 32 }}
            >
              {emptyMessage}
            </T>
          ) : (
            <View style={{ gap: 28 }}>
              {shown.slice(0, visibleCount).map((recipe, idx) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  tint={CARD_TINTS[idx % CARD_TINTS.length]}
                  // Saved/cooked copies were stored earlier, so their pantry badges could be out of date.
                  showPantryInfo={view === 'forYou'}
                  saved={saved.ids.has(recipe.id)}
                  cooked={cooked.ids.has(recipe.id)}
                  onOpen={() => setDetail(recipe)}
                  onToggleSaved={() => toggleSaved(recipe)}
                  onToggleCooked={() => toggleCooked(recipe)}
                />
              ))}
              {visibleCount < shown.length && (
                <Pressable
                  onPress={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  accessibilityRole="button"
                  className="items-center rounded-full border border-stone-200 active:bg-stone-50"
                  style={{ height: 48, justifyContent: 'center' }}
                >
                  <T weight="medium" className="text-[13px] text-stone-600">
                    Load more recipes
                  </T>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <RecipeFiltersSheet
        visible={filtersOpen}
        filters={filters}
        onChange={setFilters}
        onClose={() => setFiltersOpen(false)}
      />
      <RecipeDetailSheet recipe={detail} onClose={() => setDetail(null)} />
    </>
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
  const used = recipe.usesSources?.filter((u) => u.source === 'yours').length ?? 0;
  const expiring = recipe.expiringIngredients.length;
  const missing = missingItemsCount(recipe.ingredientMatch);

  return (
    <View style={{ gap: 12 }}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Open ${recipe.name}`} style={{ gap: 12 }}>
        <View
          className="items-center justify-center overflow-hidden"
          style={{ height: 200, borderRadius: 24, backgroundColor: tint }}
        >
          {recipe.imageUrl ? (
            <Image source={{ uri: recipe.imageUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
          ) : (
            <T className="text-[64px]">{recipe.emoji}</T>
          )}
          {showPantryInfo && used > 0 && (
            <View
              className="absolute flex-row items-center bg-white/90"
              style={{ top: 12, left: 12, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, gap: 6 }}
            >
              <View className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <T weight="medium" className="text-[10px] text-stone-800">
                Uses {used} of your items
              </T>
            </View>
          )}
        </View>

        <View>
          <T weight="display" className="text-[20px] leading-[25px]">
            {recipe.name}
          </T>
          <T className="text-[12px] text-stone-500" style={{ marginTop: 4 }}>
            {recipe.cookTime} · {recipe.difficulty} · Saves ~${recipe.savingsEstimate}
          </T>
        </View>

        {showPantryInfo && (
          <View className="flex-row flex-wrap" style={{ gap: 6 }}>
            {expiring > 0 && (
              <View
                className="flex-row items-center border border-red-200 bg-red-50"
                style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, gap: 6 }}
              >
                <View className="w-1.5 h-1.5 rounded-full bg-red-500" />
                <T weight="medium" className="text-[11px] text-red-700">
                  {expiring} expiring soon
                </T>
              </View>
            )}
            <View className="border border-stone-200" style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <T weight="medium" className="text-[11px] text-stone-700">
                {missing === 0 ? 'All in your pantry' : `Missing ${missing}${missing === 4 ? '+' : ''}`}
              </T>
            </View>
          </View>
        )}
      </Pressable>

      <Pressable
        onPress={onToggleSaved}
        accessibilityRole="button"
        accessibilityLabel={saved ? 'Remove from saved' : 'Save recipe'}
        hitSlop={8}
        className="absolute items-center justify-center bg-white/90 active:opacity-70"
        style={{ top: 12, right: 12, width: 36, height: 36, borderRadius: 18 }}
      >
        <T className="text-[17px]">{saved ? '♥' : '♡'}</T>
      </Pressable>

      <Pressable
        onPress={onToggleCooked}
        accessibilityRole="button"
        className={`items-center justify-center rounded-full active:opacity-80 ${
          cooked ? 'bg-white border border-stone-300' : 'bg-stone-900'
        }`}
        style={{ height: 48 }}
      >
        <T weight="medium" className={`text-[13px] ${cooked ? 'text-stone-900' : 'text-white'}`}>
          {cooked ? 'Undo cooked' : 'Mark as cooked'}
        </T>
      </Pressable>
    </View>
  );
}
