import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { getDaysLeft, getUrgency } from '@/shared/ingredientUtils';
import { ingredientToPantryInsert, ingredientToPantryUpdate, pantryRowToIngredient } from '@/shared/pantryItems';
import type { Ingredient } from '@/shared/types';

import { supabase } from './supabase';

/** Same key as the web guest pantry. */
const GUEST_STORAGE_KEY = 'scraps.guest.pantry.v1';

export type PantryMode = { kind: 'user'; userId: string } | { kind: 'guest' };

type PantryState = {
  mode: PantryMode;
  items: Ingredient[];
  loading: boolean;
  error: string | null;
  saving: boolean;
  reload: () => Promise<void>;
  add: (ingredient: Ingredient) => Promise<boolean>;
  update: (id: string, changes: Partial<Ingredient>) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  /** Update shared flags after sharing changes (no database write; sharing lives in share_listings). */
  setSharedIds: (sharedIds: Set<string>) => void;
};

const PantryContext = createContext<PantryState | null>(null);

export function usePantry() {
  const value = useContext(PantryContext);
  if (!value) throw new Error('usePantry must be used inside PantryProvider');
  return value;
}

const byExpiry = (a: Ingredient, b: Ingredient) => a.daysLeft - b.daysLeft;

/** Recompute days-left and urgency from the stored expiry date. */
function withFreshDates(item: Ingredient): Ingredient {
  const daysLeft = getDaysLeft(item.expiryDate);
  return { ...item, daysLeft, urgency: getUrgency(daysLeft) };
}

/** Apply edits the same way the web app does (count <= 0 is handled by the caller). */
function applyChanges(current: Ingredient, changes: Partial<Ingredient>): Ingredient {
  const next = { ...current, ...changes };
  if (changes.count !== undefined && current.count !== changes.count) {
    next.estimatedValue =
      current.count > 0 ? current.estimatedValue * (changes.count / current.count) : current.estimatedValue;
  }
  return withFreshDates(next);
}

function isIngredient(value: unknown): value is Ingredient {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    ['id', 'name', 'quantity', 'unit', 'expiryDate', 'emoji'].every((key) => typeof item[key] === 'string') &&
    typeof item.count === 'number' &&
    Number.isFinite(item.count) &&
    item.count > 0 &&
    typeof item.estimatedValue === 'number' &&
    Number.isFinite(item.estimatedValue) &&
    Number.isFinite(Date.parse(item.expiryDate as string))
  );
}

const newGuestId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function PantryProvider({ mode, children }: { mode: PantryMode; children: ReactNode }) {
  const [items, setItems] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const itemsRef = useRef<Ingredient[]>([]);
  // Guest writes are blocked if the stored pantry couldn't be read, so we never overwrite it.
  const guestReadable = useRef(false);

  const userId = mode.kind === 'user' ? mode.userId : null;

  const commit = (next: Ingredient[]) => {
    itemsRef.current = [...next].sort(byExpiry);
    setItems(itemsRef.current);
  };

  const saveGuest = (next: Ingredient[]): boolean => {
    if (!guestReadable.current) {
      setError('Your saved guest pantry couldn’t be read, so changes are paused to protect it.');
      return false;
    }
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
      commit(next);
      setError(null);
      return true;
    } catch {
      setError('We couldn’t save that change on this phone. Please try again.');
      return false;
    }
  };

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (userId === null) {
      try {
        const stored = localStorage.getItem(GUEST_STORAGE_KEY);
        const parsed: unknown = stored ? JSON.parse(stored) : [];
        if (!Array.isArray(parsed) || !parsed.every(isIngredient)) throw new Error('Invalid guest pantry');
        guestReadable.current = true;
        commit(parsed.map(withFreshDates));
      } catch {
        guestReadable.current = false;
        setError('We couldn’t read your guest pantry on this phone. Your saved items have not been changed.');
      }
      setLoading(false);
      return;
    }

    const [{ data, error: loadError }, { data: ownListings, error: listingError }] = await Promise.all([
      supabase.from('pantry_items').select('*').eq('user_id', userId).order('expires_on', { ascending: true }),
      // Same as the website: which of my items are currently shared with friends.
      supabase.from('share_listings').select('pantry_item_id').eq('owner_id', userId).eq('status', 'active'),
    ]);
    if (loadError) {
      console.error('Failed to load pantry:', loadError);
      setError('We couldn’t load your pantry. Pull down to try again.');
    } else {
      if (listingError) console.error('Failed to load sharing status:', listingError);
      const sharedIds = new Set((ownListings ?? []).map((l) => l.pantry_item_id));
      commit((data ?? []).map((row) => ({ ...pantryRowToIngredient(row), isShared: sharedIds.has(row.id) })));
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Days-left changes at midnight, so refresh it whenever the app comes back to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') commit(itemsRef.current.map(withFreshDates));
    });
    return () => sub.remove();
  }, []);

  const remove = async (id: string): Promise<boolean> => {
    if (userId === null) return saveGuest(itemsRef.current.filter((item) => item.id !== id));

    setSaving(true);
    setError(null);
    const { error: deleteError } = await supabase.from('pantry_items').delete().eq('id', id);
    setSaving(false);
    if (deleteError) {
      console.error('Failed to delete ingredient:', deleteError);
      setError('We couldn’t remove that pantry item. Please try again.');
      return false;
    }
    commit(itemsRef.current.filter((item) => item.id !== id));
    return true;
  };

  const add = async (ingredient: Ingredient): Promise<boolean> => {
    if (userId === null) {
      return saveGuest([...itemsRef.current, withFreshDates({ ...ingredient, id: newGuestId(), isShared: false, autoShared: false })]);
    }

    setSaving(true);
    setError(null);
    const { data, error: insertError } = await supabase
      .from('pantry_items')
      .insert(ingredientToPantryInsert(ingredient))
      .select()
      .single();
    setSaving(false);
    if (insertError || !data) {
      console.error('Failed to save ingredient:', insertError);
      setError('We couldn’t save that pantry item. Please try again.');
      return false;
    }
    commit([...itemsRef.current, pantryRowToIngredient(data)]);
    return true;
  };

  const update = async (id: string, changes: Partial<Ingredient>): Promise<boolean> => {
    const current = itemsRef.current.find((item) => item.id === id);
    if (!current) return false;
    if (changes.count !== undefined && changes.count <= 0) return remove(id);

    const next = applyChanges(current, changes);
    if (userId === null) {
      return saveGuest(itemsRef.current.map((item) => (item.id === id ? next : item)));
    }

    setSaving(true);
    setError(null);
    const { data, error: updateError } = await supabase
      .from('pantry_items')
      .update(ingredientToPantryUpdate(next))
      .eq('id', id)
      .select()
      .single();
    setSaving(false);
    if (updateError || !data) {
      console.error('Failed to update ingredient:', updateError);
      setError('We couldn’t update that pantry item. Please try again.');
      return false;
    }
    const saved = { ...pantryRowToIngredient(data), isShared: current.isShared };
    commit(itemsRef.current.map((item) => (item.id === id ? saved : item)));
    return true;
  };

  const setSharedIds = useCallback((sharedIds: Set<string>) => {
    const current = itemsRef.current;
    if (current.every((item) => item.isShared === sharedIds.has(item.id))) return;
    itemsRef.current = current.map((item) => ({ ...item, isShared: sharedIds.has(item.id) }));
    setItems(itemsRef.current);
  }, []);

  return (
    <PantryContext.Provider value={{ mode, items, loading, error, saving, reload, add, update, remove, setSharedIds }}>
      {children}
    </PantryContext.Provider>
  );
}
