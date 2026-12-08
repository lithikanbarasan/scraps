import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { getDaysLeft, getUrgency } from '@/shared/ingredientUtils';
import type { FriendPost } from '@/shared/types';

import { usePantry } from './pantry';
import { supabase } from './supabase';

// Ported from the web app's social logic in components/ScrapsApp.tsx and types in components/Social.tsx.

export type FriendConnection = {
  id: string;
  otherId: string;
  name: string;
  handle: string | null;
  status: string;
  incoming: boolean;
};

export type ShareRequest = {
  id: string;
  listingId: string;
  direction: 'incoming' | 'outgoing';
  personName: string;
  ingredientName: string;
  ingredientEmoji: string;
  quantity: string;
  status: string;
  /** Changes whenever the request changes, including when a friend asks for the same item again. */
  updatedAt: string;
};

export type Resolution = 'accepted' | 'declined' | 'cancelled';

type SocialState = {
  enabled: boolean;
  loading: boolean;
  error: string | null;
  myHandle: string | null;
  connections: FriendConnection[];
  friendPosts: FriendPost[];
  shareRequests: ShareRequest[];
  /** Invites and item requests waiting on me (drives the tab badge). */
  pendingCount: number;
  refresh: () => Promise<void>;
  setHandle: (handle: string) => Promise<boolean>;
  /** Like setHandle, but says why it failed so the edit-profile sheet can show "taken". */
  changeHandle: (handle: string) => Promise<HandleResult>;
  invite: (handle: string) => Promise<boolean>;
  respond: (connectionId: string, status: 'accepted' | 'declined') => Promise<void>;
  toggleShare: (pantryItemId: string) => Promise<boolean>;
  requestItem: (listingId: string) => Promise<boolean>;
  resolveRequest: (requestId: string, resolution: Resolution) => Promise<void>;
};

const SocialContext = createContext<SocialState | null>(null);

export function useSocial() {
  const value = useContext(SocialContext);
  if (!value) throw new Error('useSocial must be used inside SocialProvider');
  return value;
}

export const HANDLE_PATTERN = /^[a-z0-9_]{3,24}$/;

export type HandleResult = 'ok' | 'invalid' | 'taken' | 'failed';

const fullName = (p?: { first_name: string | null; last_name: string | null }) =>
  [p?.first_name, p?.last_name].filter(Boolean).join(' ') || 'Friend';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2);

/** Social features need an account; for guests (userId null) everything stays empty. */
export function SocialProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const { items, setSharedIds } = usePantry();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [myHandle, setMyHandle] = useState<string | null>(null);
  const [connections, setConnections] = useState<FriendConnection[]>([]);
  const [friendPosts, setFriendPosts] = useState<FriendPost[]>([]);
  const [shareRequests, setShareRequests] = useState<ShareRequest[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const loadId = useRef(0);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const myLoad = ++loadId.current;
    const uid = userId;
    setLoading(true);
    const [meResult, friendsResult, listingsResult, requestsResult] = await Promise.all([
      supabase.from('profiles').select('handle').eq('id', uid).maybeSingle(),
      supabase.from('friendships').select('*').or(`requester_id.eq.${uid},addressee_id.eq.${uid}`),
      supabase.from('share_listings').select('*').eq('status', 'active'),
      supabase.from('exchange_requests').select('*').order('created_at', { ascending: false }),
    ]);
    if (myLoad !== loadId.current) return;
    if (friendsResult.error || listingsResult.error || requestsResult.error) {
      console.error('Failed to load social data:', friendsResult.error ?? listingsResult.error ?? requestsResult.error);
      setError('Could not load your friends and shared food. Pull down to try again.');
      setLoading(false);
      return;
    }
    const friends = friendsResult.data ?? [];
    const listings = listingsResult.data ?? [];
    const requests = requestsResult.data ?? [];

    const peopleIds = [
      ...new Set([
        ...friends.map((f) => (f.requester_id === uid ? f.addressee_id : f.requester_id)),
        ...requests.map((r) => (r.owner_id === uid ? r.requester_id : r.owner_id)),
      ]),
    ];
    const itemIds = listings.map((l) => l.pantry_item_id);
    const [peopleResult, itemsResult] = await Promise.all([
      peopleIds.length
        ? supabase.from('profiles').select('id,first_name,last_name,handle').in('id', peopleIds)
        : Promise.resolve({ data: [], error: null }),
      itemIds.length
        ? supabase.from('pantry_items').select('*').in('id', itemIds)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (myLoad !== loadId.current) return;
    if (peopleResult.error || itemsResult.error) {
      console.error('Failed to load shared items:', peopleResult.error ?? itemsResult.error);
      setError('Could not load shared items. Pull down to try again.');
      setLoading(false);
      return;
    }
    const people = new Map((peopleResult.data ?? []).map((p) => [p.id, p]));
    const rows = new Map((itemsResult.data ?? []).map((i) => [i.id, i]));

    setMyHandle(meResult.data?.handle ?? null);
    setConnections(
      friends
        .filter((f) => f.status !== 'declined')
        .map((f) => {
          const otherId = f.requester_id === uid ? f.addressee_id : f.requester_id;
          const person = people.get(otherId);
          return {
            id: f.id,
            otherId,
            name: fullName(person),
            handle: person?.handle ?? null,
            status: f.status,
            incoming: f.addressee_id === uid,
          };
        }),
    );
    setShareRequests(
      requests.map((r) => {
        const otherId = r.owner_id === uid ? r.requester_id : r.owner_id;
        return {
          id: r.id,
          listingId: r.listing_id,
          direction: r.owner_id === uid ? ('incoming' as const) : ('outgoing' as const),
          personName: fullName(people.get(otherId)),
          ingredientName: r.ingredient_name,
          ingredientEmoji: r.ingredient_emoji,
          quantity: r.quantity,
          status: r.status,
          updatedAt: r.updated_at,
        };
      }),
    );
    setFriendPosts(
      listings.flatMap((l) => {
        const row = rows.get(l.pantry_item_id);
        if (!row) return [];
        const daysLeft = getDaysLeft(row.expires_on);
        if (daysLeft < 0) return []; // Expired items are hidden from the feed, like the website.
        const name = l.owner_id === uid ? 'You' : fullName(people.get(l.owner_id));
        return [
          {
            id: l.id,
            pantryItemId: l.pantry_item_id,
            friendName: name,
            friendInitials: initials(name),
            ingredientName: row.name,
            ingredientEmoji: row.emoji,
            daysLeft,
            urgency: getUrgency(daysLeft),
            quantity: `${row.count} ${row.unit}`,
            isAutoShared: false,
            requested: false,
          },
        ];
      }),
    );
    setSharedIds(new Set(listings.filter((l) => l.owner_id === uid).map((l) => l.pantry_item_id)));
    setError(null);
    setLoading(false);
  }, [userId, setSharedIds]);

  useEffect(() => {
    if (!userId) {
      setConnections([]);
      setFriendPosts([]);
      setShareRequests([]);
      setMyHandle(null);
      return;
    }
    void refresh();
    // Catch new invites and requests when the app comes back to the foreground.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [userId, refresh]);

  const fail = (message: string, cause: unknown) => {
    console.error(message, cause);
    setError(message);
  };

  const changeHandle = async (handle: string): Promise<HandleResult> => {
    if (!userId) return 'failed';
    if (!HANDLE_PATTERN.test(handle)) return 'invalid';
    const { data, error: updateError } = await supabase
      .from('profiles')
      .update({ handle })
      .eq('id', userId)
      .select('handle')
      .single();
    // 23505 = the unique index on handles: someone else already has it.
    if (updateError?.code === '23505') return 'taken';
    if (updateError || !data) return 'failed';
    setMyHandle(data.handle);
    return 'ok';
  };

  const setHandle = async (handle: string) => (await changeHandle(handle)) === 'ok';

  const invite = async (handle: string) => {
    if (!userId) return false;
    const { data, error: findError } = await supabase.rpc('find_profile_by_handle', { lookup_handle: handle });
    if (findError || !data?.[0]) return false;
    const { error: insertError } = await supabase
      .from('friendships')
      .insert({ requester_id: userId, addressee_id: data[0].id });
    if (insertError) return false;
    void refresh();
    return true;
  };

  const respond = async (connectionId: string, status: 'accepted' | 'declined') => {
    if (!userId) return;
    const { error: updateError } = await supabase
      .from('friendships')
      .update({ status })
      .eq('id', connectionId)
      .eq('addressee_id', userId);
    if (updateError) fail('Could not respond to the invitation.', updateError);
    else void refresh();
  };

  const toggleShare = async (pantryItemId: string) => {
    if (!userId) return false;
    const current = itemsRef.current.find((i) => i.id === pantryItemId);
    if (!current) return false;
    let actionError: unknown = null;
    if (current.isShared) {
      // Resolve by pantry ID so equal-name items stay distinct.
      const { data, error: lookupError } = await supabase
        .from('share_listings')
        .select('id')
        .eq('pantry_item_id', pantryItemId)
        .eq('owner_id', userId)
        .eq('status', 'active')
        .maybeSingle();
      if (lookupError) actionError = lookupError;
      else if (data) actionError = (await supabase.rpc('close_share_listing', { target_listing_id: data.id })).error;
      else actionError = new Error('Listing not found');
    } else {
      actionError = (await supabase.from('share_listings').insert({ pantry_item_id: pantryItemId, owner_id: userId })).error;
    }
    if (actionError) {
      fail('Could not change sharing. Please try again.', actionError);
      return false;
    }
    await refresh();
    return true;
  };

  const requestItem = async (listingId: string) => {
    const { error: rpcError } = await supabase.rpc('request_share_listing', { target_listing_id: listingId });
    if (rpcError) {
      fail(rpcError.message, rpcError);
      return false;
    }
    void refresh();
    return true;
  };

  const resolveRequest = async (requestId: string, resolution: Resolution) => {
    const { error: rpcError } = await supabase.rpc('resolve_share_request', {
      target_request_id: requestId,
      resolution,
    });
    if (rpcError) fail(rpcError.message, rpcError);
    else void refresh();
  };

  const pendingCount =
    connections.filter((c) => c.incoming && c.status === 'pending').length +
    shareRequests.filter((r) => r.direction === 'incoming' && r.status === 'pending').length;

  return (
    <SocialContext.Provider
      value={{
        enabled: !!userId,
        loading,
        error,
        myHandle,
        connections,
        friendPosts,
        shareRequests,
        pendingCount,
        refresh,
        setHandle,
        changeHandle,
        invite,
        respond,
        toggleShare,
        requestItem,
        resolveRequest,
      }}
    >
      {children}
    </SocialContext.Provider>
  );
}
