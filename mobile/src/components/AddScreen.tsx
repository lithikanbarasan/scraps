import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, TextInput, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { usePantry } from '@/lib/pantry';
import {
  estimateExpiryDate,
  getDaysLeft,
  getIngredientEmoji,
  getUrgency,
  parseAddBatchCount,
} from '@/shared/ingredientUtils';
import type { Ingredient } from '@/shared/types';

import ScanPanel from './ScanPanel';
import { DateField, FieldLabel, GuestBanner, PrimaryButton, ScreenHeader, T, urgencyDot, urgencyText } from './ui';

const UNITS = ['count', 'oz', 'lbs', 'kg', 'g', 'pint', 'bag', 'gallon', 'cup', 'bunch'];

const segmentShadow = {
  shadowColor: '#1c1917',
  shadowOpacity: 0.08,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
} as const;

const inputClass ='border-b border-stone-200 py-3 text-[15px] text-stone-900 font-sans';

export default function AddScreen() {
  const { add, saving, error } = usePantry();
  const { guest, exitGuest } = useAuth();
  const [tab, setTab] = useState<'manual' | 'scan'>('manual');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('count');
  // null until the person picks a date; until then we suggest one from the name.
  const [pickedExpiry, setPickedExpiry] = useState<string | null>(null);
  const [estimatedValue, setEstimatedValue] = useState('');
  const [success, setSuccess] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const trimmed = name.trim();
  const expiryDate = pickedExpiry ?? estimateExpiryDate(trimmed);
  const days = getDaysLeft(expiryDate);
  const urgency = getUrgency(days);

  const handleAdd = async () => {
    if (!trimmed) return;
    const isCountableUnit = unit === 'count' || unit === 'bag';
    const ingredient: Ingredient = {
      id: Date.now().toString(),
      name: trimmed,
      quantity: quantity || '1',
      unit,
      count: isCountableUnit ? parseAddBatchCount(quantity || '1') : 1,
      expiryDate,
      daysLeft: days,
      urgency,
      estimatedValue: Number.parseFloat(estimatedValue) || 0,
      emoji: getIngredientEmoji(trimmed),
      isShared: false,
      autoShared: false,
    };

    const ok = await add(ingredient);
    if (!ok) return;
    setName('');
    setQuantity('');
    setUnit('count');
    setPickedExpiry(null);
    setEstimatedValue('');
    setSuccess(true);
    // Like the web app: show the confirmation briefly, then go back to the pantry.
    timer.current = setTimeout(() => {
      setSuccess(false);
      router.navigate('/');
    }, 900);
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior="padding">
      <ScrollView className="flex-1" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
        <ScreenHeader />
        {guest && <GuestBanner onSignIn={exitGuest} />}

        <View className="px-6 pt-3 pb-12 gap-6">
          <View>
            <T weight="display" className="text-[34px] leading-[38px] tracking-[-0.3px]">
              Add to pantry.
            </T>
          </View>

          <View className="flex-row bg-stone-100 rounded-full" style={{ padding: 5 }}>
            {(['manual', 'scan'] as const).map((id) => {
              const active = tab === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setTab(id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className={`flex-1 rounded-full items-center justify-center ${active ? 'bg-white' : ''}`}
                  style={[{ height: 44 }, active && segmentShadow]}
                >
                  <T weight="medium" className={`text-[14px] ${active ? 'text-stone-900' : 'text-stone-500'}`}>
                    {id === 'manual' ? 'Manual' : 'Scan'}
                  </T>
                </Pressable>
              );
            })}
          </View>

          {tab === 'scan' ? (
            <ScanPanel />
          ) : (
            <>
              {error && (
                <T className="text-[12px] text-red-600" accessibilityRole="alert">
                  {error}
                </T>
              )}

              <View>
                <FieldLabel>Ingredient</FieldLabel>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Baby spinach"
                  placeholderTextColorClassName="accent-stone-300"
                  autoCapitalize="sentences"
                  returnKeyType="next"
                  className={inputClass}
                />
                {trimmed !== '' && (
                  <T className="text-[11px] text-stone-400 mt-1.5">
                    {getIngredientEmoji(trimmed)}{'  '}
                    {getIngredientEmoji(trimmed) !== '🛒' ? 'Recognized' : 'Will use generic icon'}
                  </T>
                )}
              </View>

              <View>
                <FieldLabel>Quantity</FieldLabel>
                <TextInput
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="decimal-pad"
                  placeholder="1"
                  placeholderTextColorClassName="accent-stone-300"
                  className={inputClass}
                />
              </View>

              <View>
                <FieldLabel>Unit</FieldLabel>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-6 mt-2" contentContainerClassName="px-6 gap-2">
                  {UNITS.map((u) => {
                    const active = unit === u;
                    return (
                      <Pressable
                        key={u}
                        onPress={() => setUnit(u)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        className={`px-4 py-2 rounded-full border active:opacity-70 ${
                          active ? 'bg-stone-900 border-stone-900' : 'bg-white border-stone-300'
                        }`}
                      >
                        <T weight="medium" className={`text-[13px] ${active ? 'text-white' : 'text-stone-700'}`}>
                          {u}
                        </T>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View>
                <FieldLabel>Expires</FieldLabel>
                <DateField value={expiryDate} onChange={setPickedExpiry} />
                <View className="mt-2 flex-row items-center gap-2">
                  <View className={`w-1.5 h-1.5 rounded-full ${urgencyDot[urgency]}`} />
                  <T weight="medium" className={`text-[12px] ${urgencyText[urgency]}`}>
                    {days <= 0 ? 'Expires today' : `${days} days left`}
                  </T>
                  {pickedExpiry === null && trimmed !== '' && (
                    <T className="text-[11px] text-stone-400">· Suggested for {trimmed.toLowerCase()}</T>
                  )}
                </View>
              </View>

              <View>
                <FieldLabel>Estimated value</FieldLabel>
                <View className="flex-row items-center gap-1 border-b border-stone-200">
                  <T className="text-[15px] text-stone-400">$</T>
                  <TextInput
                    value={estimatedValue}
                    onChangeText={setEstimatedValue}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColorClassName="accent-stone-300"
                    className="flex-1 py-3 text-[15px] text-stone-900 font-sans"
                  />
                </View>
              </View>

              <PrimaryButton
                label={success ? 'Added ✓' : 'Add to pantry'}
                onPress={() => void handleAdd()}
                disabled={!trimmed || success}
                busy={saving}
              />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
