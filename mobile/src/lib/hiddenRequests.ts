import { useCallback, useState } from 'react';

import type { ShareRequest } from './social';

// Finished requests the user cleared from their Requests list. This only hides them on this phone:
// nothing changes in the database, so the claim, the handover and the friend's view all stay as they were.
// Each entry is the request's id plus its last update, so if a friend asks for the same item again
// (which reuses the request), the new request shows up instead of staying hidden.
const storageKey = (userId: string) => `scraps.requests.hidden.v1.${userId}`;

const hideKey = (r: ShareRequest) => `${r.id}@${r.updatedAt}`;

function load(userId: string): Set<string> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : []);
  } catch {
    return new Set();
  }
}

export function useHiddenRequests(userId: string | undefined) {
  const [hidden, setHidden] = useState<Set<string>>(() => (userId ? load(userId) : new Set()));

  const isHidden = useCallback((r: ShareRequest) => hidden.has(hideKey(r)), [hidden]);

  const hide = useCallback(
    (r: ShareRequest) => {
      if (!userId) return;
      setHidden((current) => {
        const next = new Set(current).add(hideKey(r));
        try {
          localStorage.setItem(storageKey(userId), JSON.stringify([...next]));
        } catch {
          // Not critical: the request just reappears after a restart.
        }
        return next;
      });
    },
    [userId],
  );

  return { isHidden, hide };
}
