import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '@/lib/auth';
import { usePantry } from '@/lib/pantry';
import { useProfile } from '@/lib/profile';
import { useSocial } from '@/lib/social';
import { getDaysLeft, getUrgency } from '@/shared/ingredientUtils';
import type { Ingredient, UrgencyLevel } from '@/shared/types';

import {
  DateField,
  daysLeftLabel,
  FieldLabel,
  GuestBanner,
  OutlineButton,
  PrimaryButton,
  ScreenHeader,
  T,
  urgencyDot,
  urgencyText,
} from './ui';

type Filter = 'all' | UrgencyLevel;

// Playfair Display defaults to old-style digits (its 0 looks like an "o"); use full-height, even-width digits.
const liningNums = { fontVariant: ['lining-nums', 'tabular-nums'] } as const;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'red', label: 'Urgent' },
  { id: 'yellow', label: 'Soon' },
  { id: 'green', label: 'Fresh' },
];

const SECTION_TITLE: Record<Filter, string> = {
  all: 'Use first',
  red: 'Urgent items',
  yellow: 'Coming up',
  green: 'Plenty of time',
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 18) return 'Good afternoon,';
  return 'Good evening,';
}

export default function PantryScreen() {
  const { items, loading, error, reload } = usePantry();
  const { firstName } = useProfile();
  const { guest, exitGuest } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = filter === 'all' ? items : items.filter((i) => i.urgency === filter);
  const totalValue = items.reduce((sum, i) => sum + i.estimatedValue, 0);
  // "Expiring soon" and "At risk" both mean Urgent + Soon (5 days or less), so the two always agree.
  const expiringSoon = items.filter((i) => i.urgency !== 'green');
  const atRisk = expiringSoon.reduce((sum, i) => sum + i.estimatedValue, 0);
  const expiringCount = expiringSoon.length;
  const detail = detailId ? items.find((i) => i.id === detailId) : undefined;

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  return (
    <>
      <ScrollView
        className="flex-1 bg-white"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        <ScreenHeader />
        {guest && <GuestBanner onSignIn={exitGuest} />}

        <View className="px-6 pt-3 pb-10 gap-7">
          <View>
            <T weight="display" className="text-[34px] leading-[38px] tracking-[-0.3px]">
              {greeting()}
              {'\n'}
              {guest ? 'guest' : firstName ?? 'there'}.
            </T>
            <T className="text-[13px] text-stone-500 mt-3">
              You have <T weight="medium">{expiringCount} {expiringCount === 1 ? 'item' : 'items'}</T> expiring soon.
            </T>
          </View>

          <View className="border-b border-stone-200 pb-3 flex-row items-end gap-5">
            <Stat label="Pantry value" value={`$${totalValue.toFixed(0)}`} />
            <View className="w-px h-9 bg-stone-200" />
            <Stat label="At risk" value={`$${atRisk.toFixed(0)}`} />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-6" contentContainerClassName="px-6 gap-2">
            {FILTERS.map(({ id, label }) => {
              const active = filter === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setFilter(id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  className={`px-5 py-2 rounded-full flex-row items-center gap-2 border active:opacity-70 ${
                    active ? 'bg-stone-900 border-stone-900' : 'bg-white border-stone-300'
                  }`}
                >
                  {id !== 'all' && <View className={`w-1.5 h-1.5 rounded-full ${urgencyDot[id]}`} />}
                  <T weight="medium" className={`text-[13px] ${active ? 'text-white' : 'text-stone-700'}`}>
                    {label}
                  </T>
                </Pressable>
              );
            })}
          </ScrollView>

          <View>
            <View className="flex-row items-baseline justify-between mb-1">
              <T weight="display" className="text-[20px]">
                {SECTION_TITLE[filter]}
              </T>
              <T className="text-[12px] text-stone-400">{filtered.length} {filtered.length === 1 ? 'item' : 'items'}</T>
            </View>

            {loading && !refreshing ? (
              <T className="py-8 text-center text-[13px] text-stone-500">Loading your pantry…</T>
            ) : error ? (
              <View className="py-8 items-center gap-3">
                <T className="text-[13px] text-red-600 text-center" accessibilityRole="alert">
                  {error}
                </T>
                <Pressable onPress={() => void reload()} className="rounded-full border border-stone-300 px-4 py-2 active:opacity-70">
                  <T className="text-[12px] text-stone-700">Try again</T>
                </Pressable>
              </View>
            ) : filtered.length === 0 ? (
              <T className="py-8 text-center text-[13px] text-stone-500">
                {items.length === 0 ? 'Your pantry is empty. Add your first item to get started.' : 'Nothing here right now.'}
              </T>
            ) : (
              filtered.map((ing, idx) => (
                <ItemRow key={ing.id} ingredient={ing} first={idx === 0} onPress={() => setDetailId(ing.id)} />
              ))
            )}
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={!!detail}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setDetailId(null)}
      >
        {detail && <ItemDetail key={detail.id} ingredient={detail} onClose={() => setDetailId(null)} />}
      </Modal>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <T weight="display" className="text-[22px] leading-[24px]" style={liningNums}>
        {value}
      </T>
      <T className="text-[10px] uppercase tracking-[1.5px] text-stone-400 mt-1.5">{label}</T>
    </View>
  );
}

function ItemRow({ ingredient: ing, first, onPress }: { ingredient: Ingredient; first: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${ing.name}, ${daysLeftLabel(ing.daysLeft)}`}
      className={`flex-row items-center gap-4 py-4 active:bg-stone-50 ${first ? '' : 'border-t border-stone-100'}`}
    >
      <View className="w-12 h-12 rounded-full bg-stone-50 items-center justify-center">
        <T className="text-2xl">{ing.emoji}</T>
      </View>
      <View className="flex-1 min-w-0">
        <View className="flex-row items-center gap-2">
          <View className={`w-1.5 h-1.5 rounded-full ${urgencyDot[ing.urgency]}`} />
          <T weight="medium" numberOfLines={1} className="flex-1 text-[15px]">
            {ing.name}
          </T>
        </View>
        <T className="text-[12px] text-stone-400 mt-0.5 ml-3.5">
          {ing.count || ing.quantity} {ing.unit} · ${ing.estimatedValue.toFixed(2)}
        </T>
      </View>
      <View className="items-end" style={{ gap: 3 }}>
        <T weight="medium" className={`text-[13px] ${urgencyText[ing.urgency]}`}>
          {daysLeftLabel(ing.daysLeft)}
        </T>
        {ing.isShared && <T className="text-[11px] text-emerald-700">Shared</T>}
      </View>
    </Pressable>
  );
}

function ItemDetail({ ingredient, onClose }: { ingredient: Ingredient; onClose: () => void }) {
  const { update, remove, saving, error } = usePantry();
  const social = useSocial();
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [draftExpiry, setDraftExpiry] = useState(ingredient.expiryDate);
  const [draftCost, setDraftCost] = useState(String(ingredient.estimatedValue));
  const draftDays = getDaysLeft(draftExpiry);
  const draftUrgency = getUrgency(draftDays);

  const adjustCount = async (delta: number) => {
    const next = ingredient.count + delta;
    if (next <= 0) {
      confirmRemove();
      return;
    }
    await update(ingredient.id, { count: next });
  };

  const save = async () => {
    const cost = Number.parseFloat(draftCost);
    const ok = await update(ingredient.id, {
      expiryDate: draftExpiry,
      estimatedValue: Number.isFinite(cost) ? cost : 0,
    });
    if (ok) onClose();
  };

  const confirmRemove = () => {
    Alert.alert(`Remove ${ingredient.name}?`, 'It will be removed from your pantry.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void remove(ingredient.id).then((ok) => {
            if (ok) onClose();
          });
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior="padding">
      <ScrollView contentContainerClassName="px-6 pt-8 pb-12 gap-6" keyboardShouldPersistTaps="handled">
        <View className="flex-row items-start gap-4">
          <View className="w-14 h-14 rounded-full bg-stone-50 items-center justify-center">
            <T className="text-3xl">{ingredient.emoji}</T>
          </View>
          <View className="flex-1">
            <T weight="display" className="text-[24px] leading-[28px]">
              {ingredient.name}
            </T>
            <T className="text-[13px] text-stone-500 mt-1">
              {ingredient.count} {ingredient.unit === 'count' ? 'items' : ingredient.unit}
            </T>
          </View>
        </View>

        {(error || shareError) && (
          <T className="text-[12px] text-red-600" accessibilityRole="alert">
            {shareError ?? error}
          </T>
        )}

        <View>
          <FieldLabel>Quantity</FieldLabel>
          <View className="flex-row items-center gap-4 mt-2">
            <CountButton label="−" accessibilityLabel="Decrease count" disabled={saving} onPress={() => void adjustCount(-1)} />
            <T weight="display" className="text-[28px] min-w-[32px] text-center" style={liningNums}>
              {ingredient.count}
            </T>
            <CountButton label="+" accessibilityLabel="Increase count" disabled={saving} onPress={() => void adjustCount(1)} />
          </View>
        </View>

        <View>
          <FieldLabel>Expiration date</FieldLabel>
          <DateField value={draftExpiry} onChange={setDraftExpiry} />
          <View className="mt-2 flex-row items-center gap-2">
            <View className={`w-1.5 h-1.5 rounded-full ${urgencyDot[draftUrgency]}`} />
            <T weight="medium" className={`text-[12px] ${urgencyText[draftUrgency]}`}>
              {draftDays < 0
                ? `Expired ${Math.abs(draftDays)} days ago`
                : draftDays === 0
                  ? 'Expires today'
                  : `${draftDays} days left`}
            </T>
          </View>
        </View>

        <View>
          <FieldLabel>Estimated cost</FieldLabel>
          <View className="flex-row items-center gap-1 border-b border-stone-200">
            <T className="text-[15px] text-stone-400">$</T>
            <TextInput
              value={draftCost}
              onChangeText={setDraftCost}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColorClassName="accent-stone-300"
              className="flex-1 py-3 text-[15px] text-stone-900 font-sans"
            />
          </View>
        </View>

        <View className="gap-3 mt-2">
          <PrimaryButton label="Save changes" onPress={() => void save()} busy={saving} />
          {social.enabled && (
            // Same rule as the website: expired items can be unshared but not newly shared.
            <OutlineButton
              label={
                sharing
                  ? 'Updating…'
                  : ingredient.isShared
                    ? 'Unshare from friends'
                    : ingredient.daysLeft < 0
                      ? 'Expired — update date to share'
                      : 'Share with friends'
              }
              disabled={saving || sharing || (ingredient.daysLeft < 0 && !ingredient.isShared)}
              onPress={() => {
                setSharing(true);
                setShareError(null);
                void social
                  .toggleShare(ingredient.id)
                  .then((ok) => {
                    if (!ok) setShareError('Could not change sharing. Please try again.');
                  })
                  .finally(() => setSharing(false));
              }}
            />
          )}
          <OutlineButton label="Cancel" onPress={onClose} />
          <OutlineButton label="Remove from pantry" tone="danger" disabled={saving} onPress={confirmRemove} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function CountButton({
  label,
  accessibilityLabel,
  onPress,
  disabled,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={`w-11 h-11 rounded-full border border-stone-300 items-center justify-center active:bg-stone-100 ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <T weight="medium" className="text-xl leading-[24px]">
        {label}
      </T>
    </Pressable>
  );
}
