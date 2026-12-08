import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { useProfile } from '@/lib/profile';
import { useSocial } from '@/lib/social';
import { supabase } from '@/lib/supabase';

import EditProfileSheet from './EditProfileSheet';
import { LegalLinks, OutlineButton, PrimaryButton, ScreenHeader, T } from './ui';

export default function ProfileScreen() {
  const { session, guest, exitGuest } = useAuth();
  const { firstName, lastName } = useProfile();
  const { myHandle } = useSocial();
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);

  if (guest || !session) {
    return (
      <ScrollView className="flex-1 bg-white" contentInsetAdjustmentBehavior="automatic">
        <ScreenHeader />
        <View className="px-6 pt-3 pb-10 gap-6">
          <T weight="display" className="text-[34px] leading-[38px]">
            You’re a guest.
          </T>
          <T className="text-[13px] text-stone-500 leading-[20px]">
            Your pantry is saved only on this phone. Create an account to keep it safe, use it on the web, and share
            with friends.
          </T>
          <PrimaryButton label="Sign in / Sign up" onPress={exitGuest} />
          <LegalLinks />
        </View>
      </ScrollView>
    );
  }

  const fullName = [firstName, lastName].filter(Boolean).join(' ');
  const initials = [firstName, lastName].map((n) => n?.[0]?.toUpperCase() ?? '').join('') || '?';

  const signOut = () => {
    Alert.alert('Sign out?', 'Your pantry stays saved to your account.', [
      { text: 'Stay signed in', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          void supabase.auth.signOut().then(({ error: signOutError }) => {
            if (signOutError) setError('We couldn’t sign you out. Please try again.');
          });
        },
      },
    ]);
  };

  const deleteAccount = () => {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your profile, pantry, friends, shared items and requests. It can’t be undone.',
      [
        { text: 'Keep my account', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: () => void runDelete(),
        },
      ],
    );
  };

  const runDelete = async () => {
    setDeleting(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('delete_own_account');
    if (rpcError) {
      console.error('Failed to delete account:', rpcError);
      setError('We couldn’t delete your account. Please try again.');
      setDeleting(false);
      return;
    }
    // The user no longer exists on the server, so only clear the session on this phone.
    await supabase.auth.signOut({ scope: 'local' });
  };

  return (
    <ScrollView className="flex-1 bg-white" contentInsetAdjustmentBehavior="automatic">
      <ScreenHeader />
      <View className="px-6 pt-3 pb-10 gap-7">
        <View>
          <T weight="display" className="text-[34px] leading-[38px]">
            Hi, {firstName ?? 'there'}.
          </T>
          <T className="text-[13px] text-stone-500 mt-3">Your account.</T>
        </View>

        <Pressable
          onPress={() => setEditing(true)}
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          className="border border-stone-200 rounded-2xl flex-row items-center active:bg-stone-50"
          style={{ padding: 16, gap: 16 }}
        >
          <View className="w-12 h-12 rounded-full bg-stone-100 border border-stone-200 items-center justify-center">
            <T weight="semibold" className="text-sm text-stone-600">
              {initials}
            </T>
          </View>
          <View className="flex-1 min-w-0">
            {fullName !== '' && (
              <T weight="medium" numberOfLines={1} className="text-[15px]">
                {fullName}
              </T>
            )}
            {myHandle && (
              <T numberOfLines={1} className="text-[12px] text-stone-500 mt-0.5">
                @{myHandle}
              </T>
            )}
            {/* Own line, wrapping if needed, so the whole address is readable. */}
            <T className="text-[12px] text-stone-500 mt-0.5">{session.user.email}</T>
          </View>
          <T weight="medium" className="text-[13px] text-stone-500">
            Edit
          </T>
        </Pressable>
        <EditProfileSheet visible={editing} email={session.user.email ?? ''} onClose={() => setEditing(false)} />

        {error && (
          <T className="text-[12px] text-red-600" accessibilityRole="alert">
            {error}
          </T>
        )}

        <View className="gap-3">
          <OutlineButton label="Sign out" onPress={signOut} disabled={deleting} />
          <OutlineButton
            label={deleting ? 'Deleting…' : 'Delete account'}
            tone="danger"
            onPress={deleteAccount}
            disabled={deleting}
          />
        </View>
        <LegalLinks />
      </View>
    </ScrollView>
  );
}
