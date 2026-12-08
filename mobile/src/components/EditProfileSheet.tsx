import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, TextInput, View, type TextInputProps } from 'react-native';

import { useProfile } from '@/lib/profile';
import { HANDLE_PATTERN, useSocial } from '@/lib/social';

import { FieldLabel, PrimaryButton, T } from './ui';

/** Edit first name, last name and @handle. Opened by tapping the card on the Profile tab. */
export default function EditProfileSheet({
  visible,
  email,
  onClose,
}: {
  visible: boolean;
  /** Shown so the full address is visible; it can't be changed here. */
  email: string;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {/* Mounted only while open, so the fields start from the saved values each time. */}
      {visible && <EditProfileForm email={email} onClose={onClose} />}
    </Modal>
  );
}

function EditProfileForm({ email, onClose }: { email: string; onClose: () => void }) {
  const { firstName, lastName, saveNames } = useProfile();
  const { myHandle, changeHandle } = useSocial();
  const [first, setFirst] = useState(firstName ?? '');
  const [last, setLast] = useState(lastName ?? '');
  const [handle, setHandle] = useState(myHandle ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const nextFirst = first.trim();
    const nextLast = last.trim();
    const nextHandle = handle.trim().toLowerCase().replace(/^@/, '');
    if (!nextFirst || !nextLast) {
      setError('Enter both your first and last name.');
      return;
    }
    const handleChanged = nextHandle !== (myHandle ?? '');
    if (handleChanged && !nextHandle) {
      setError('Enter a handle so friends can find you.');
      return;
    }
    if (handleChanged && !HANDLE_PATTERN.test(nextHandle)) {
      setError('Handles are 3–24 lowercase letters, numbers or _.');
      return;
    }

    setSaving(true);
    setError(null);
    // The handle goes first: it's the only part that can be rejected (if someone else has it).
    if (handleChanged) {
      const result = await changeHandle(nextHandle);
      if (result !== 'ok') {
        setSaving(false);
        setError(result === 'taken' ? 'That handle is taken. Try another one.' : 'We couldn’t save your handle. Please try again.');
        return;
      }
    }
    if (nextFirst !== (firstName ?? '') || nextLast !== (lastName ?? '')) {
      const saved = await saveNames(nextFirst, nextLast);
      if (!saved) {
        setSaving(false);
        setError('We couldn’t save your name. Please try again.');
        return;
      }
    }
    setSaving(false);
    onClose();
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior="padding">
      <View
        className="flex-row items-center justify-between border-b border-stone-100"
        style={{ paddingHorizontal: 24, paddingTop: 24, paddingBottom: 12, gap: 12 }}
      >
        <T weight="display" className="text-[22px] leading-[28px] flex-1">
          Edit profile
        </T>
        <Pressable onPress={onClose} accessibilityRole="button" hitSlop={8} className="active:opacity-60">
          <T weight="semibold" className="text-[14px]">
            Cancel
          </T>
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 24, gap: 24 }}
      >
        <View className="flex-row" style={{ gap: 16 }}>
          <Field label="First name" value={first} onChangeText={setFirst} autoComplete="given-name" textContentType="givenName" autoCapitalize="words" />
          <Field label="Last name" value={last} onChangeText={setLast} autoComplete="family-name" textContentType="familyName" autoCapitalize="words" />
        </View>

        <View style={{ gap: 6 }}>
          <FieldLabel>Handle</FieldLabel>
          <View className="flex-row items-center border-b border-stone-300">
            <T className="text-[16px] text-stone-400">@</T>
            <TextInput
              value={handle}
              onChangeText={(text) => setHandle(text.toLowerCase().replace(/\s/g, ''))}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={24}
              placeholder="yourname"
              placeholderTextColor="#d6d3d1"
              className="flex-1 font-sans text-[16px] text-stone-900"
              style={{ paddingVertical: 8 }}
            />
          </View>
          <T className="text-[12px] text-stone-500 leading-[17px]">
            Friends find you by your handle. Changing it keeps your friends, and your old handle becomes free for
            others.
          </T>
        </View>

        <View style={{ gap: 6 }}>
          <FieldLabel>Email</FieldLabel>
          <T className="text-[16px] text-stone-500 border-b border-stone-100" style={{ paddingVertical: 8 }}>
            {email}
          </T>
        </View>

        {error && (
          <T className="text-[12px] text-red-600" accessibilityRole="alert">
            {error}
          </T>
        )}

        <PrimaryButton label="Save" onPress={() => void save()} busy={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, ...inputProps }: { label: string } & TextInputProps) {
  return (
    <View className="flex-1" style={{ gap: 6 }}>
      <FieldLabel>{label}</FieldLabel>
      <TextInput
        {...inputProps}
        className="border-b border-stone-300 font-sans text-[16px] text-stone-900"
        style={{ paddingVertical: 8 }}
      />
    </View>
  );
}
