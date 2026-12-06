import '../global.css';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { PlayfairDisplay_500Medium, PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display';
import { useFonts } from 'expo-font';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AuthScreen from '@/components/AuthScreen';
import { AuthProvider, useAuth } from '@/lib/auth';
import { PantryProvider } from '@/lib/pantry';
import { ProfileProvider } from '@/lib/profile';
import { SocialProvider } from '@/lib/social';

// Keep the splash screen up until fonts are loaded and we know who is signed in.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function Gate() {
  const { session, loading, guest } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PlayfairDisplay_500Medium,
    PlayfairDisplay_600SemiBold,
  });
  // If fonts fail to load, carry on with system fonts rather than hanging on the splash screen.
  const ready = !loading && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;
  if (!session && !guest) return <AuthScreen />;

  const userId = session?.user.id ?? null;
  return (
    // Keyed so switching between guest and an account starts from a clean pantry state.
    <ProfileProvider userId={userId}>
      <PantryProvider key={userId ?? 'guest'} mode={userId ? { kind: 'user', userId } : { kind: 'guest' }}>
        <SocialProvider userId={userId}>
          <Slot />
        </SocialProvider>
      </PantryProvider>
    </ProfileProvider>
  );
}
