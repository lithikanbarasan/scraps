import DateTimePicker from '@react-native-community/datetimepicker';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View, type TextProps } from 'react-native';

import type { UrgencyLevel } from '@/shared/types';

// React Native has no font inheritance and needs one family per weight,
// so text weight is a prop rather than a font-medium class.
const FONT = {
  regular: 'font-sans',
  medium: 'font-sans-medium',
  semibold: 'font-sans-semibold',
  display: 'font-display',
  'display-semibold': 'font-display-semibold',
} as const;

export function T({
  weight = 'regular',
  className = '',
  ...props
}: TextProps & { weight?: keyof typeof FONT; className?: string }) {
  return <Text {...props} className={`${FONT[weight]} text-stone-900 ${className}`} />;
}

export const urgencyDot: Record<UrgencyLevel, string> = {
  red: 'bg-red-500',
  yellow: 'bg-amber-400',
  green: 'bg-emerald-500',
};

export const urgencyText: Record<UrgencyLevel, string> = {
  red: 'text-red-600',
  yellow: 'text-amber-600',
  green: 'text-stone-400',
};

export function daysLeftLabel(daysLeft: number): string {
  if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)}d ago`;
  if (daysLeft === 0) return 'Today';
  if (daysLeft === 1) return '1 day';
  return `${daysLeft} days`;
}

/** "YYYY-MM-DD" in local time, the format pantry expiry dates are stored in. */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function ScreenHeader() {
  return (
    <T weight="display-semibold" className="text-center text-[30px] leading-[38px] tracking-[-0.6px] pt-1 pb-3">
      Scraps
    </T>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <T weight="medium" className="text-[10px] uppercase tracking-[1.5px] text-stone-400">
      {children}
    </T>
  );
}

export function DateField({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  return (
    <View className="flex-row items-center py-2 border-b border-stone-200">
      <DateTimePicker
        value={fromISODate(value)}
        mode="date"
        display="compact"
        themeVariant="light"
        accentColor="#1c1917"
        onValueChange={(_event, date) => onChange(toISODate(date))}
      />
    </View>
  );
}

const buttonSize = { minHeight: 48, paddingHorizontal: 24 } as const;

export function PrimaryButton({
  label,
  onPress,
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const inactive = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      className={`rounded-full items-center justify-center active:opacity-80 ${inactive ? 'bg-stone-200' : 'bg-stone-900'}`}
      style={buttonSize}
    >
      {busy ? (
        <ActivityIndicator color="#78716c" />
      ) : (
        <T weight="medium" className={`text-[13px] ${inactive ? 'text-stone-400' : 'text-white'}`}>
          {label}
        </T>
      )}
    </Pressable>
  );
}

export function OutlineButton({
  label,
  onPress,
  disabled,
  tone = 'default',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
}) {
  const danger = tone === 'danger';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={buttonSize}
      className={`rounded-full items-center justify-center border active:opacity-70 ${
        danger ? 'border-red-200 bg-red-50' : 'border-stone-300 bg-white'
      } ${disabled ? 'opacity-50' : ''}`}
    >
      <T weight="medium" className={`text-[13px] ${danger ? 'text-red-700' : 'text-stone-700'}`}>
        {label}
      </T>
    </Pressable>
  );
}

const segmentShadow = {
  shadowColor: '#1c1917',
  shadowOpacity: 0.08,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
} as const;

/** Pill-style segmented switch (Manual | Scan, For you | Saved | Cooked). */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: V; label: string }[];
  value: V;
  onChange: (next: V) => void;
}) {
  return (
    <View className="flex-row bg-stone-100 rounded-full" style={{ padding: 5 }}>
      {options.map(({ id, label }) => {
        const active = value === id;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={`flex-1 rounded-full items-center justify-center ${active ? 'bg-white' : ''}`}
            style={[{ height: 44 }, active && segmentShadow]}
          >
            <T weight="medium" className={`text-[14px] ${active ? 'text-stone-900' : 'text-stone-500'}`}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const SITE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://scraps-one.vercel.app';

/** Privacy Policy · Support links (Apple requires the privacy policy to be reachable in the app). */
export function LegalLinks() {
  const open = (path: string) => void WebBrowser.openBrowserAsync(`${SITE_URL}${path}`);
  return (
    <View className="flex-row items-center justify-center" style={{ gap: 14, paddingVertical: 8 }}>
      <Pressable onPress={() => open('/privacy')} accessibilityRole="link" hitSlop={6} className="active:opacity-60">
        <T className="text-[12px] text-stone-500 underline">Privacy Policy</T>
      </Pressable>
      <T className="text-[12px] text-stone-300">·</T>
      <Pressable onPress={() => open('/support')} accessibilityRole="link" hitSlop={6} className="active:opacity-60">
        <T className="text-[12px] text-stone-500 underline">Support</T>
      </Pressable>
    </View>
  );
}

export function GuestBanner({ onSignIn }: { onSignIn: () => void }) {
  return (
    <View className="mx-6 mb-2 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 flex-row items-center gap-3">
      <T className="flex-1 text-[12px] leading-[17px] text-stone-600">
        Guest mode · Your pantry is saved only on this phone.
      </T>
      <Pressable onPress={onSignIn} accessibilityRole="button" className="active:opacity-60">
        <T weight="semibold" className="text-[12px] underline">
          Sign in
        </T>
      </Pressable>
    </View>
  );
}
