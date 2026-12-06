import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Linking, Modal, Pressable, ScrollView, View } from 'react-native';

import {
  activeFilterCount,
  CUISINE_OPTIONS,
  DIETARY_OPTIONS,
  DIFFICULTY_OPTIONS,
  EMPTY_FILTERS,
  MATCH_OPTIONS,
  TIME_OPTIONS,
  type RecipeFilters,
} from '@/lib/recipeFilters';
import { findUseSource, isExpiringIngredient } from '@/shared/recipeIngredientMeta';
import type { Recipe } from '@/shared/types';

import { PrimaryButton, T } from './ui';

function SheetHeader({ title, actionLabel, onAction }: { title: string; actionLabel: string; onAction: () => void }) {
  return (
    <View
      className="flex-row items-center justify-between border-b border-stone-100"
      style={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 12, gap: 12 }}
    >
      <T weight="display" className="text-[22px] leading-[28px] flex-1">
        {title}
      </T>
      <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8} className="active:opacity-60">
        <T weight="semibold" className="text-[14px]">
          {actionLabel}
        </T>
      </Pressable>
    </View>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <T weight="medium" className="text-[11px] uppercase tracking-[1.3px] text-stone-400" style={{ marginBottom: 10 }}>
      {children}
    </T>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`rounded-full border active:opacity-70 ${active ? 'bg-stone-900 border-stone-900' : 'bg-white border-stone-300'}`}
      style={{ paddingHorizontal: 14, paddingVertical: 8 }}
    >
      <T weight="medium" className={`text-[13px] ${active ? 'text-white' : 'text-stone-700'}`}>
        {label}
      </T>
    </Pressable>
  );
}

/** Single-choice row: tapping the active chip clears it, like the website. */
function ChoiceRow<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: V; label: string }[];
  value: V | null;
  onChange: (next: V | null) => void;
}) {
  return (
    <View className="flex-row flex-wrap" style={{ gap: 8 }}>
      {options.map((o) => (
        <Chip key={o.id} label={o.label} active={value === o.id} onPress={() => onChange(value === o.id ? null : o.id)} />
      ))}
    </View>
  );
}

export function RecipeFiltersSheet({
  visible,
  filters,
  onChange,
  onClose,
}: {
  visible: boolean;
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
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-white">
        <SheetHeader title="Filters" actionLabel="Done" onAction={onClose} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 20, gap: 26 }}>
          <View>
            <SectionLabel>Dietary</SectionLabel>
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {DIETARY_OPTIONS.map((tag) => (
                <Chip key={tag} label={tag} active={filters.dietary.has(tag)} onPress={() => toggleDietary(tag)} />
              ))}
            </View>
          </View>
          <View>
            <SectionLabel>Cook time</SectionLabel>
            <ChoiceRow
              options={TIME_OPTIONS.map(({ id, label }) => ({ id, label }))}
              value={filters.timeId}
              onChange={(timeId) => set({ timeId })}
            />
          </View>
          <View>
            <SectionLabel>Difficulty</SectionLabel>
            <ChoiceRow
              options={DIFFICULTY_OPTIONS.map((d) => ({ id: d, label: d }))}
              value={filters.difficulty}
              onChange={(difficulty) => set({ difficulty })}
            />
          </View>
          <View>
            <SectionLabel>Cuisine</SectionLabel>
            <ChoiceRow
              options={CUISINE_OPTIONS.map((c) => ({ id: c, label: c }))}
              value={filters.cuisine}
              onChange={(cuisine) => set({ cuisine })}
            />
          </View>
          <View>
            <SectionLabel>Ingredient match</SectionLabel>
            <ChoiceRow options={MATCH_OPTIONS} value={filters.match} onChange={(match) => set({ match })} />
          </View>
        </ScrollView>
        <View className="border-t border-stone-100" style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32, gap: 10 }}>
          <PrimaryButton label="Show recipes" onPress={onClose} />
          {count > 0 && (
            <Pressable
              onPress={() => onChange({ ...EMPTY_FILTERS, dietary: new Set() })}
              accessibilityRole="button"
              className="items-center active:opacity-60"
              style={{ paddingVertical: 8 }}
            >
              <T weight="medium" className="text-[13px] text-stone-600 underline">
                Clear all filters
              </T>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

export function RecipeDetailSheet({ recipe, onClose }: { recipe: Recipe | null; onClose: () => void }) {
  return (
    <Modal visible={!!recipe} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {recipe && <RecipeDetail recipe={recipe} onClose={onClose} />}
    </Modal>
  );
}

function RecipeDetail({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const wasteAmt = recipe.wasteSavings ?? recipe.savingsEstimate;
  const meta = `${recipe.cookTime} · ${recipe.difficulty} · Saves ~$${recipe.savingsEstimate}`;

  return (
    <View className="flex-1 bg-white">
      <SheetHeader title={recipe.name} actionLabel="Done" onAction={onClose} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 20, paddingBottom: 48, gap: 24 }}>
        {recipe.imageUrl ? (
          <View style={{ gap: 12 }}>
            <View className="overflow-hidden border border-stone-100" style={{ borderRadius: 20, height: 220 }}>
              <Image source={{ uri: recipe.imageUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            </View>
            <T className="text-[12px] text-stone-500">{meta}</T>
          </View>
        ) : (
          <View className="flex-row items-center" style={{ gap: 16 }}>
            <T className="text-[56px]">{recipe.emoji}</T>
            <T className="text-[12px] text-stone-500 flex-1">{meta}</T>
          </View>
        )}

        {recipe.youtubeUrl && (
          <Pressable
            onPress={() => void Linking.openURL(recipe.youtubeUrl!)}
            accessibilityRole="link"
            className="flex-row items-center justify-center rounded-full border border-stone-300 active:bg-stone-50"
            style={{ height: 44, gap: 8 }}
          >
            <T className="text-[14px]">▶</T>
            <T weight="medium" className="text-[13px]">
              Watch video
            </T>
          </Pressable>
        )}

        <View>
          <SectionLabel>Ingredients</SectionLabel>
          <View style={{ gap: 12 }}>
            {recipe.allIngredients.map((ing, idx) => {
              const expiring = isExpiringIngredient(recipe, ing);
              const source = findUseSource(recipe, ing);
              return (
                <View key={`${idx}-${ing}`} className="flex-row items-start" style={{ gap: 10 }}>
                  <View
                    className={`w-1.5 h-1.5 rounded-full ${expiring ? 'bg-red-500' : 'bg-stone-300'}`}
                    style={{ marginTop: 7 }}
                  />
                  <View className="flex-1">
                    <T weight="medium" className="text-[14px]">
                      {ing}
                    </T>
                    {source?.source === 'yours' && (
                      <T className="text-[11px] text-emerald-700" style={{ marginTop: 2 }}>
                        In your pantry
                      </T>
                    )}
                    {source?.source === 'friend' && source.friendName && (
                      <T className="text-[11px] text-stone-600" style={{ marginTop: 2 }}>
                        {source.friendName} may have this.
                      </T>
                    )}
                    {!source && expiring && (
                      <T className="text-[11px] text-red-600" style={{ marginTop: 2 }}>
                        Expiring soon, using this saves waste.
                      </T>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
          {(recipe.usesSources?.length ?? 0) > 0 && (
            <T className="text-[12px] text-stone-600 leading-[19px]" style={{ marginTop: 16 }}>
              This recipe uses food you already have, about{' '}
              <T weight="semibold" className="text-[12px]">
                ${wasteAmt}
              </T>{' '}
              saved from waste when you cook it tonight.
            </T>
          )}
        </View>

        <View>
          <SectionLabel>Steps</SectionLabel>
          <View style={{ gap: 14 }}>
            {recipe.steps.map((step, i) => (
              <View key={i} className="flex-row" style={{ gap: 10 }}>
                <T weight="medium" className="text-[13px] text-stone-400" style={{ width: 20 }}>
                  {i + 1}.
                </T>
                <T className="flex-1 text-[13px] text-stone-800 leading-[20px]">{step}</T>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
