import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from '@/components/SafeArea';
import { LegalLinks } from '@/components/ui';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

// Password reset reuses the web flow until the app handles reset links itself.
const FORGOT_PASSWORD_URL = 'https://scraps-one.vercel.app/forgot-password';

type Mode = 'signIn' | 'signUp';

export default function AuthScreen() {
  const { enterGuest } = useAuth();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError(null);
    setStatus(null);

    const normalizedFirstName = firstName.trim();
    const normalizedLastName = lastName.trim();
    const normalizedEmail = email.trim();
    if (mode === 'signUp' && (!normalizedFirstName || !normalizedLastName)) {
      setError('Enter both your first and last name.');
      return;
    }
    if (!normalizedEmail || !password) {
      setError('Enter your email and password.');
      return;
    }
    if (mode === 'signUp' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const result =
      mode === 'signIn'
        ? await supabase.auth.signInWithPassword({ email: normalizedEmail, password })
        : await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: {
              data: { first_name: normalizedFirstName, last_name: normalizedLastName },
            },
          });
    setSubmitting(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }
    if (mode === 'signUp' && !result.data.session) {
      setStatus('Check your email to confirm your account, then sign in.');
    }
  };

  const toggleMode = () => {
    setMode((current) => (current === 'signIn' ? 'signUp' : 'signIn'));
    setError(null);
    setStatus(null);
  };

  return (
    <SafeAreaView className="flex-1 bg-stone-200">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center p-4"
          keyboardShouldPersistTaps="handled"
        >
          <View className="rounded-[28px] bg-white border border-stone-300 p-7">
            <Text className="text-[34px] text-stone-900">Scraps</Text>
            <Text className="text-[13px] text-stone-500 mt-2">
              {mode === 'signIn' ? 'Sign in to your pantry.' : 'Create your pantry account.'}
            </Text>

            <View className="mt-7 gap-5">
              {mode === 'signUp' && (
                <View className="flex-row gap-4">
                  <Field
                    label="First name"
                    value={firstName}
                    onChangeText={setFirstName}
                    autoComplete="given-name"
                    textContentType="givenName"
                    autoCapitalize="words"
                  />
                  <Field
                    label="Last name"
                    value={lastName}
                    onChangeText={setLastName}
                    autoComplete="family-name"
                    textContentType="familyName"
                    autoCapitalize="words"
                  />
                </View>
              )}
              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                autoComplete="email"
                textContentType="emailAddress"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
                textContentType={mode === 'signIn' ? 'password' : 'newPassword'}
                autoCapitalize="none"
                returnKeyType="go"
                onSubmitEditing={() => void submit()}
              />

              {error && (
                <Text className="text-[12px] text-red-600" accessibilityRole="alert">
                  {error}
                </Text>
              )}
              {status && <Text className="text-[12px] text-emerald-700">{status}</Text>}

              <Pressable
                onPress={() => void submit()}
                disabled={submitting}
                accessibilityRole="button"
                className={`rounded-full py-3 items-center active:opacity-80 ${
                  submitting ? 'bg-stone-300' : 'bg-stone-900'
                }`}
              >
                {submitting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text className="text-[13px] font-medium text-white">
                    {mode === 'signIn' ? 'Sign in' : 'Create account'}
                  </Text>
                )}
              </Pressable>
            </View>

            <Pressable
              onPress={enterGuest}
              accessibilityRole="button"
              className="mt-4 rounded-full border border-stone-300 py-3 items-center active:bg-stone-100"
            >
              <Text className="text-[13px] font-medium text-stone-900">Continue as guest</Text>
            </Pressable>

            {mode === 'signIn' && (
              <Pressable
                onPress={() => void WebBrowser.openBrowserAsync(FORGOT_PASSWORD_URL)}
                accessibilityRole="link"
                className="mt-4 py-1 items-center active:opacity-60"
              >
                <Text className="text-sm text-stone-900 underline">Forgot password?</Text>
              </Pressable>
            )}

            <Pressable
              onPress={toggleMode}
              accessibilityRole="button"
              className="mt-5 rounded-lg py-2 items-center active:bg-stone-100"
            >
              <Text className="text-[12px] text-stone-600">
                {mode === 'signIn'
                  ? 'Need an account? Sign up'
                  : 'Already have an account? Sign in'}
              </Text>
            </Pressable>
          </View>
          <LegalLinks />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, ...inputProps }: { label: string } & TextInputProps) {
  return (
    <View className="flex-1 gap-2">
      <Text className="text-[11px] uppercase tracking-[1.3px] text-stone-400 font-medium">
        {label}
      </Text>
      <TextInput
        {...inputProps}
        className="border-b border-stone-300 py-2 text-[16px] text-stone-900"
      />
    </View>
  );
}
