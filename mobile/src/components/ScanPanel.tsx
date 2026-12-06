import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';

import { usePantry } from '@/lib/pantry';
import { supabase } from '@/lib/supabase';
import { fetchDetectedIngredients, type DetectedIngredient } from '@/shared/fetchDetectedIngredients';
import { estimateExpiryDate, getDaysLeft, getIngredientEmoji, getUrgency } from '@/shared/ingredientUtils';
import type { Ingredient } from '@/shared/types';

import { DateField, OutlineButton, PrimaryButton, T, urgencyDot, urgencyText } from './ui';

// Same compression as the web scanner: longest side 1024px, 70% JPEG.
const MAX_DIMENSION = 1024;
const JPEG_QUALITY = 0.7;

// Same wording as the server's 401 response.
const SIGN_IN_TO_SCAN = 'Sign in to scan groceries. You can still add items manually.';

type ReviewItem = {
  id: string;
  name: string;
  count: string;
  expiryDate: string;
  estimatedValue: string;
  selected: boolean;
};

function toReviewItem(item: DetectedIngredient, idx: number): ReviewItem {
  return {
    id: `${Date.now()}-${idx}`,
    name: item.name,
    count: String(Math.max(1, item.count)),
    expiryDate: estimateExpiryDate(item.name),
    estimatedValue: item.estimatedValue ? item.estimatedValue.toFixed(2) : '',
    selected: true,
  };
}

function toIngredient(item: ReviewItem): Ingredient {
  const count = Math.max(1, Math.floor(Number.parseFloat(item.count) || 1));
  const daysLeft = getDaysLeft(item.expiryDate);
  const name = item.name.trim();
  return {
    id: item.id,
    name,
    quantity: String(count),
    unit: 'count',
    count,
    expiryDate: item.expiryDate,
    daysLeft,
    urgency: getUrgency(daysLeft),
    estimatedValue: Number.parseFloat(item.estimatedValue) || 0,
    emoji: getIngredientEmoji(name),
    isShared: false,
    autoShared: false,
  };
}

/** Shrink the photo and return it as base64 JPEG (no data-URL prefix), like the web's compressImage. */
async function compressToBase64(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_DIMENSION || asset.height > MAX_DIMENSION) {
    context.resize(asset.width >= asset.height ? { width: MAX_DIMENSION } : { height: MAX_DIMENSION });
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY, base64: true });
  if (!result.base64) throw new Error('Unable to process the selected image.');
  return result.base64;
}

export default function ScanPanel() {
  const { add } = usePantry();
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [reviewItems, setReviewItems] = useState<ReviewItem[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [addedNames, setAddedNames] = useState<string[]>([]);

  // Scanning needs an account (it uses the server's Gemini quota). Checked before the camera opens,
  // so a guest's photo is never uploaded.
  const getAccessToken = async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token ?? null;
    if (!token) setScanError(SIGN_IN_TO_SCAN);
    return token;
  };

  const scanAsset = async (asset: ImagePicker.ImagePickerAsset, accessToken: string) => {
    setPreviewUri(asset.uri);
    setScanError(null);
    setAddedNames([]);
    setScanning(true);
    try {
      const base64 = await compressToBase64(asset);
      const detected = await fetchDetectedIngredients(base64, accessToken);
      if (detected.length === 0) {
        setScanError('No ingredients were detected. Try a clearer, well-lit grocery photo.');
        return;
      }
      setSaveError(null);
      setReviewItems(detected.map(toReviewItem));
    } catch (error) {
      console.error('Scan failed:', error);
      setScanError(
        error instanceof Error && error.message
          ? error.message
          : 'Scan failed. Please check your connection and try again.',
      );
    } finally {
      setScanning(false);
    }
  };

  const takePhoto = async () => {
    const accessToken = await getAccessToken();
    if (!accessToken) return;
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera access is off', 'Allow camera access in Settings to scan groceries.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled && result.assets[0]) await scanAsset(result.assets[0], accessToken);
  };

  const uploadPhoto = async () => {
    const accessToken = await getAccessToken();
    if (!accessToken) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled && result.assets[0]) await scanAsset(result.assets[0], accessToken);
  };

  const updateItem = (id: string, changes: Partial<ReviewItem>) =>
    setReviewItems((items) => items?.map((item) => (item.id === id ? { ...item, ...changes } : item)) ?? null);

  const selected = (reviewItems ?? []).filter((item) => item.selected && item.name.trim() !== '');

  const saveSelected = async () => {
    if (selected.length === 0) return;
    setSaving(true);
    setSaveError(null);
    const saved: string[] = [];
    for (const item of selected) {
      const ok = await add(toIngredient(item));
      if (!ok) {
        // Keep the unsaved items in the review list so nothing is lost.
        setReviewItems((items) => items?.filter((x) => !saved.includes(x.id)) ?? null);
        setSaveError(
          saved.length > 0
            ? `Saved ${saved.length} of ${selected.length}. We couldn’t save the rest — please try again.`
            : 'We couldn’t save the scanned items. Please try again.',
        );
        setSaving(false);
        return;
      }
      saved.push(item.id);
    }
    setSaving(false);
    setAddedNames(selected.map((item) => `${item.count} ${item.name.trim()}`));
    setReviewItems(null);
    setPreviewUri(null);
  };

  return (
    <View className="gap-5">
      <View
        className="overflow-hidden border border-stone-200 bg-stone-50 items-center justify-center"
        style={{ borderRadius: 28, minHeight: 300 }}
      >
        {previewUri && <Image source={{ uri: previewUri }} className="absolute inset-0 opacity-30" resizeMode="cover" />}
        <View className="items-center gap-3 px-6 py-8 w-full">
          {scanning ? (
            <>
              <ActivityIndicator color="#1c1917" />
              <T className="text-[13px] text-stone-600">Finding ingredients…</T>
            </>
          ) : (
            <>
              <T className="text-[32px]">📷</T>
              <T className="text-[13px] text-stone-600 text-center">Point at your fridge, pantry, or grocery cart.</T>
              <View style={{ width: 240, gap: 10, marginTop: 8 }}>
                <PrimaryButton label="Take photo" onPress={() => void takePhoto()} />
                <OutlineButton label="Upload photo" onPress={() => void uploadPhoto()} />
              </View>
            </>
          )}
        </View>
      </View>

      {scanError && (
        <T className="text-[13px] text-red-600 text-center" accessibilityRole="alert">
          {scanError}
        </T>
      )}
      {addedNames.length > 0 && (
        <T className="text-[13px] text-emerald-700 text-center">Added {addedNames.join(', ')} ✓</T>
      )}
      <T className="text-[12px] text-stone-500 text-center leading-[18px]">
        Snap or upload a grocery photo. AI detects ingredients, quantities, and estimated expiry — review and edit before
        saving.
      </T>

      <Modal
        visible={reviewItems !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          if (!saving) setReviewItems(null);
        }}
      >
        <KeyboardAvoidingView className="flex-1 bg-white" behavior="padding">
          <View className="flex-row items-center justify-between px-6 pt-6 pb-3 border-b border-stone-100">
            <View>
              <T weight="display" className="text-[22px]">
                Review scan
              </T>
              <T className="text-[12px] text-stone-500 mt-0.5">
                {reviewItems?.length ?? 0} detected · edit before saving
              </T>
            </View>
            <Pressable
              onPress={() => setReviewItems(null)}
              disabled={saving}
              accessibilityRole="button"
              className="px-3 py-1.5 rounded-lg active:bg-stone-100"
            >
              <T weight="semibold" className="text-[13px]">
                Close
              </T>
            </Pressable>
          </View>

          <ScrollView contentContainerClassName="px-6 py-5 gap-4" keyboardShouldPersistTaps="handled">
            {saveError && (
              <T className="text-[12px] text-red-600" accessibilityRole="alert">
                {saveError}
              </T>
            )}
            {(reviewItems ?? []).map((item) => (
              <ReviewRow
                key={item.id}
                item={item}
                onChange={(changes) => updateItem(item.id, changes)}
                onRemove={() => setReviewItems((items) => items?.filter((x) => x.id !== item.id) ?? null)}
              />
            ))}
            {reviewItems?.length === 0 && (
              <T className="text-[13px] text-stone-500 text-center py-6">No items left. Close and try another photo.</T>
            )}
          </ScrollView>

          <View className="px-6 pt-3 pb-8 border-t border-stone-100">
            <PrimaryButton
              label={`Add ${selected.length} ${selected.length === 1 ? 'item' : 'items'} to pantry`}
              onPress={() => void saveSelected()}
              disabled={selected.length === 0}
              busy={saving}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function ReviewRow({
  item,
  onChange,
  onRemove,
}: {
  item: ReviewItem;
  onChange: (changes: Partial<ReviewItem>) => void;
  onRemove: () => void;
}) {
  const days = getDaysLeft(item.expiryDate);
  const urgency = getUrgency(days);
  const boxInput = 'border border-stone-300 rounded-xl text-[15px] text-stone-900 font-sans bg-white';
  const boxInputStyle = { paddingHorizontal: 10, height: 40 };

  return (
    <View
      className={`rounded-2xl border ${item.selected ? 'border-stone-300 bg-stone-50' : 'border-stone-200 bg-white opacity-60'}`}
      style={{ padding: 14, gap: 12 }}
    >
      <View className="flex-row items-center" style={{ gap: 10 }}>
        <Pressable
          onPress={() => onChange({ selected: !item.selected })}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.selected }}
          accessibilityLabel={`Include ${item.name || 'item'}`}
          hitSlop={8}
          className={`w-5 h-5 rounded-md border items-center justify-center ${
            item.selected ? 'bg-stone-900 border-stone-900' : 'bg-white border-stone-300'
          }`}
        >
          {item.selected && (
            <T weight="semibold" className="text-[12px] text-white leading-[14px]">
              ✓
            </T>
          )}
        </Pressable>
        <T className="text-[20px]">{getIngredientEmoji(item.name)}</T>
        <TextInput
          value={item.name}
          onChangeText={(name) => onChange({ name })}
          placeholder="Ingredient name"
          placeholderTextColorClassName="accent-stone-400"
          className={`flex-1 ${boxInput}`}
          style={boxInputStyle}
        />
        <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel="Remove item" hitSlop={8} className="px-1 active:opacity-50">
          <T className="text-[20px] text-stone-400">×</T>
        </Pressable>
      </View>

      <View className="flex-row items-start" style={{ gap: 12 }}>
        <View style={{ width: 64, gap: 6 }}>
          <T className="text-[10px] uppercase tracking-[1.2px] text-stone-400">Qty</T>
          <TextInput
            value={item.count}
            onChangeText={(count) => onChange({ count })}
            keyboardType="number-pad"
            className={boxInput}
            style={boxInputStyle}
          />
        </View>
        <View className="flex-1" style={{ gap: 6 }}>
          <T className="text-[10px] uppercase tracking-[1.2px] text-stone-400">Expires</T>
          <DateField value={item.expiryDate} onChange={(expiryDate) => onChange({ expiryDate })} />
        </View>
        <View style={{ width: 84, gap: 6 }}>
          <T className="text-[10px] uppercase tracking-[1.2px] text-stone-400">Est. $</T>
          <TextInput
            value={item.estimatedValue}
            onChangeText={(estimatedValue) => onChange({ estimatedValue })}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColorClassName="accent-stone-400"
            className={boxInput}
            style={boxInputStyle}
          />
        </View>
      </View>

      <View className="flex-row items-center" style={{ gap: 8 }}>
        <View className={`w-1.5 h-1.5 rounded-full ${urgencyDot[urgency]}`} />
        <T weight="medium" className={`text-[11px] ${urgencyText[urgency]}`}>
          {days <= 0 ? 'Expires today' : `${days} days left`}
        </T>
      </View>
    </View>
  );
}
