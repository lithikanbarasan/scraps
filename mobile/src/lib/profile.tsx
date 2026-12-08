import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

type Names = { firstName: string | null; lastName: string | null };

type ProfileState = Names & {
  /** Saves a new first and last name to the account. Returns false if it couldn't be saved. */
  saveNames: (firstName: string, lastName: string) => Promise<boolean>;
};

const ProfileContext = createContext<ProfileState>({
  firstName: null,
  lastName: null,
  saveNames: async () => false,
});

/** Loads the signed-in user's name; guests get empty names. */
export function ProfileProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const [names, setNames] = useState<Names>({ firstName: null, lastName: null });

  useEffect(() => {
    if (!userId) {
      setNames({ firstName: null, lastName: null });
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
        setNames({
          firstName: data?.first_name?.trim() || null,
          lastName: data?.last_name?.trim() || null,
        });
      });
    return () => {
      mounted = false;
    };
  }, [userId]);

  const saveNames = useCallback(
    async (firstName: string, lastName: string) => {
      const first = firstName.trim();
      const last = lastName.trim();
      if (!userId || !first || !last) return false;
      const { data, error } = await supabase
        .from('profiles')
        .update({ first_name: first, last_name: last })
        .eq('id', userId)
        .select('first_name,last_name')
        .single();
      if (error || !data) {
        console.error('Failed to save profile:', error);
        return false;
      }
      setNames({ firstName: data.first_name, lastName: data.last_name });
      return true;
    },
    [userId],
  );

  return <ProfileContext.Provider value={{ ...names, saveNames }}>{children}</ProfileContext.Provider>;
}

export const useProfile = () => useContext(ProfileContext);
