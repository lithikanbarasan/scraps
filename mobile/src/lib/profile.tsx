import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

type Profile = { firstName: string | null; lastName: string | null };

const ProfileContext = createContext<Profile>({ firstName: null, lastName: null });

/** Loads the signed-in user's name once; guests get empty names. */
export function ProfileProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>({ firstName: null, lastName: null });

  useEffect(() => {
    if (!userId) {
      setProfile({ firstName: null, lastName: null });
      return;
    }
    let mounted = true;
    supabase
      .from('profiles')
      .select('first_name,last_name')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) console.error('Failed to load profile:', error);
        setProfile({
          firstName: data?.first_name?.trim() || null,
          lastName: data?.last_name?.trim() || null,
        });
      });
    return () => {
      mounted = false;
    };
  }, [userId]);

  return <ProfileContext.Provider value={profile}>{children}</ProfileContext.Provider>;
}

export const useProfile = () => useContext(ProfileContext);
