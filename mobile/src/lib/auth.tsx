import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

/** Remembers on this phone that the person chose "Continue as guest". */
const GUEST_FLAG_KEY = 'scraps.guest.active';

type AuthState = {
  session: Session | null;
  loading: boolean;
  guest: boolean;
  enterGuest: () => void;
  exitGuest: () => void;
};

const AuthContext = createContext<AuthState>({
  session: null,
  loading: true,
  guest: false,
  enterGuest: () => {},
  exitGuest: () => {},
});

function readGuestFlag(): boolean {
  try {
    return localStorage.getItem(GUEST_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGuestFlag(on: boolean) {
  try {
    if (on) localStorage.setItem(GUEST_FLAG_KEY, '1');
    else localStorage.removeItem(GUEST_FLAG_KEY);
  } catch {
    // Not critical: guest mode just won't be remembered after a restart.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState(readGuestFlag);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
      // Signing in ends guest mode; the guest pantry stays saved on the phone.
      if (nextSession) {
        writeGuestFlag(false);
        setGuest(false);
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const enterGuest = () => {
    writeGuestFlag(true);
    setGuest(true);
  };
  const exitGuest = () => {
    writeGuestFlag(false);
    setGuest(false);
  };

  return (
    <AuthContext.Provider value={{ session, loading, guest, enterGuest, exitGuest }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
