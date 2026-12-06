import { ScrollView, View } from 'react-native';

import { useAuth } from '@/lib/auth';

import { PrimaryButton, ScreenHeader, T } from './ui';

/** Placeholder for tabs that haven't been ported from the web app yet. */
export default function ComingSoon({
  title,
  body,
  needsAccount = false,
}: {
  title: string;
  body: string;
  needsAccount?: boolean;
}) {
  const { guest, exitGuest } = useAuth();
  const showSignIn = needsAccount && guest;

  return (
    <ScrollView className="flex-1 bg-white" contentInsetAdjustmentBehavior="automatic">
      <ScreenHeader />
      <View className="px-6 pt-3 pb-10 gap-4">
        <T weight="display" className="text-[34px] leading-[38px]">
          {title}
        </T>
        <T className="text-[13px] text-stone-500 leading-[20px]">
          {showSignIn ? 'Sign in or create an account to add friends, share items, and request food.' : body}
        </T>
        {showSignIn && (
          <View className="mt-2">
            <PrimaryButton label="Sign in / Sign up" onPress={exitGuest} />
          </View>
        )}
      </View>
    </ScrollView>
  );
}
