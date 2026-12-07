import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { useHiddenRequests } from '@/lib/hiddenRequests';
import { usePantry } from '@/lib/pantry';
import { HANDLE_PATTERN, useSocial, type Resolution, type ShareRequest } from '@/lib/social';

import ComingSoon from './ComingSoon';
import { ScreenHeader, Segmented, T } from './ui';

type Tab = 'feed' | 'mine' | 'requests' | 'friends';

/** How often to refresh while the Friends tab is open (the website uses 8s). */
const POLL_MS = 10_000;

export default function FriendsScreen() {
  const social = useSocial();
  if (!social.enabled) {
    return <ComingSoon title="Share with friends." body="" needsAccount />;
  }
  return <SignedInFriends />;
}

function SignedInFriends() {
  const {
    loading,
    error,
    myHandle,
    connections,
    friendPosts,
    shareRequests,
    refresh,
    setHandle,
    invite,
    respond,
    toggleShare,
    requestItem,
    resolveRequest,
  } = useSocial();
  const { items } = usePantry();
  const { session } = useAuth();
  const { isHidden, hide } = useHiddenRequests(session?.user.id);
  const visibleRequests = shareRequests.filter((r) => !isHidden(r));
  // Until someone picks a tab, start on Friends if they have no accepted friends yet (set a handle,
  // invite someone), otherwise on Available. Derived so it updates once connections load.
  const [pickedTab, setTab] = useState<Tab | null>(null);
  const hasFriends = connections.some((c) => c.status === 'accepted');
  const tab: Tab = pickedTab ?? (hasFriends ? 'feed' : 'friends');
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Refresh when the tab opens, then every few seconds while it stays open.
  useFocusEffect(
    useCallback(() => {
      void refresh();
      const timer = setInterval(() => void refresh(), POLL_MS);
      return () => clearInterval(timer);
    }, [refresh]),
  );

  const run = async (key: string, task: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await task();
    } finally {
      setBusy(null);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const mine = friendPosts.filter((p) => p.friendName === 'You');
  const available = friendPosts.filter((p) => p.friendName !== 'You');
  const unshared = items.filter((i) => !i.isShared && i.daysLeft >= 0);
  const pendingListings = new Set(
    shareRequests.filter((r) => r.direction === 'outgoing' && r.status === 'pending').map((r) => r.listingId),
  );
  const incomingRequests = shareRequests.filter((r) => r.direction === 'incoming' && r.status === 'pending').length;
  const incomingInvites = connections.filter((c) => c.incoming && c.status === 'pending').length;
  const withCount = (label: string, n: number) => (n ? `${label} · ${n}` : label);

  return (
    <ScrollView
      className="flex-1 bg-white"
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
    >
      <ScreenHeader />
      <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 40, gap: 20 }}>
        <View>
          <T weight="display" className="text-[34px] leading-[38px] tracking-[-0.3px]">
            Community Pantry.
          </T>
          <T className="text-[13px] text-stone-600" style={{ marginTop: 8 }}>
            Give good food a new home with friends.
          </T>
        </View>

        <Segmented
          options={[
            { id: 'friends', label: withCount('Friends', incomingInvites) },
            { id: 'feed', label: 'Available' },
            { id: 'mine', label: 'Mine' },
            { id: 'requests', label: withCount('Requests', incomingRequests) },
          ]}
          value={tab}
          onChange={setTab}
        />

        {error && (
          <T className="text-[13px] text-red-700" accessibilityRole="alert">
            {error}
          </T>
        )}
        {loading && !refreshing && connections.length + friendPosts.length + shareRequests.length === 0 && (
          <ActivityIndicator color="#1c1917" style={{ paddingVertical: 24 }} />
        )}

        {tab === 'feed' && (
          <Section title="Available from friends">
            {available.length === 0 && !loading && (
              <Empty>Nothing shared yet. Connect with friends to see their posts.</Empty>
            )}
            {available.map((post) => {
              const requested = pendingListings.has(post.id);
              return (
                <Card key={post.id}>
                  <View className="flex-row justify-between">
                    <T className="text-[12px] text-stone-600">{post.friendName}</T>
                    <T className="text-[12px] text-stone-600">
                      {post.daysLeft <= 0 ? 'Use today' : `${post.daysLeft} days left`}
                    </T>
                  </View>
                  <View className="flex-row items-center" style={{ gap: 12, marginTop: 12 }}>
                    <T className="text-[26px]">{post.ingredientEmoji}</T>
                    <View className="flex-1">
                      <T weight="medium" className="text-[16px]">
                        {post.ingredientName}
                      </T>
                      <T className="text-[12px] text-stone-600">{post.quantity}</T>
                    </View>
                  </View>
                  <View style={{ marginTop: 14 }}>
                    <SmallButton
                      label={requested ? 'Requested' : 'Request'}
                      tone={requested ? 'muted' : 'dark'}
                      disabled={busy !== null || requested}
                      busy={busy === post.id}
                      onPress={() => void run(post.id, () => requestItem(post.id))}
                      full
                    />
                  </View>
                </Card>
              );
            })}
          </Section>
        )}

        {tab === 'mine' && (
          <>
            <View className="bg-stone-100" style={{ borderRadius: 20, padding: 16 }}>
              <T weight="display" className="text-[20px]">
                Share from your pantry
              </T>
              <T className="text-[12px] text-stone-600" style={{ marginTop: 4 }}>
                Only friends you accept can see your posts.
              </T>
              {unshared.length === 0 ? (
                <T className="text-[12px] text-stone-600" style={{ marginTop: 14 }}>
                  No unshared pantry items available.
                </T>
              ) : (
                <View style={{ gap: 8, marginTop: 12 }}>
                  {unshared.map((item) => (
                    <View
                      key={item.id}
                      className="flex-row items-center bg-white"
                      style={{ borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, gap: 10 }}
                    >
                      <T className="text-[18px]">{item.emoji}</T>
                      <T numberOfLines={1} className="flex-1 text-[14px]">
                        {item.name}
                      </T>
                      <SmallButton
                        label="Share"
                        tone="dark"
                        disabled={busy !== null}
                        busy={busy === item.id}
                        onPress={() => void run(item.id, () => toggleShare(item.id))}
                      />
                    </View>
                  ))}
                </View>
              )}
            </View>

            <Section title="Your active posts">
              {mine.length === 0 && !loading && <Empty>No posts yet. Share something from your pantry above.</Empty>}
              {mine.map((post) => (
                <Card key={post.id} row>
                  <T className="text-[24px]">{post.ingredientEmoji}</T>
                  <View className="flex-1">
                    <T weight="medium" numberOfLines={1} className="text-[15px]">
                      {post.ingredientName}
                    </T>
                    <T className="text-[12px] text-stone-600">
                      {post.quantity} · {post.daysLeft <= 0 ? 'use today' : `${post.daysLeft} days left`}
                    </T>
                  </View>
                  <SmallButton
                    label="Unshare"
                    tone="outline"
                    disabled={busy !== null || !post.pantryItemId}
                    busy={busy === post.id}
                    onPress={() => post.pantryItemId && void run(post.id, () => toggleShare(post.pantryItemId!))}
                  />
                </Card>
              ))}
            </Section>
          </>
        )}

        {tab === 'requests' && (
          <Section title="Requests">
            {visibleRequests.length === 0 && !loading && <Empty>No requests yet.</Empty>}
            {visibleRequests.map((r) => {
              const resolve = (resolution: Resolution) => void run(r.id, () => resolveRequest(r.id, resolution));
              return (
                <Card key={r.id}>
                  <T className="text-[12px] text-stone-600">
                    {r.direction === 'incoming' ? `${r.personName} requested your item` : `Requested from ${r.personName}`}
                  </T>
                  <T weight="medium" className="text-[15px]" style={{ marginTop: 8 }}>
                    {r.ingredientEmoji} {r.ingredientName}
                    <T className="text-[12px] text-stone-600"> · {r.quantity}</T>
                  </T>
                  {r.status === 'pending' ? (
                    r.direction === 'incoming' ? (
                      <View className="flex-row" style={{ gap: 8, marginTop: 14 }}>
                        <View className="flex-1">
                          <SmallButton label="Decline" tone="outline" full disabled={busy !== null} onPress={() => resolve('declined')} />
                        </View>
                        <View className="flex-1">
                          <SmallButton
                            label={`Give to ${firstName(r.personName)}`}
                            tone="dark"
                            full
                            disabled={busy !== null}
                            busy={busy === r.id}
                            onPress={() => resolve('accepted')}
                          />
                        </View>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => resolve('cancelled')}
                        disabled={busy !== null}
                        accessibilityRole="button"
                        className="active:opacity-60"
                        style={{ marginTop: 12 }}
                      >
                        <T className="text-[12px] underline">Cancel request</T>
                      </Pressable>
                    )
                  ) : (
                    // Finished requests can be cleared from the list. Clearing only hides it on this
                    // phone; the claim and handover already happened and are not undone.
                    <View className="flex-row items-center justify-between" style={{ marginTop: 12 }}>
                      <T weight="semibold" className="text-[12px] text-stone-700">
                        {requestStatusText(r)}
                      </T>
                      <Pressable
                        onPress={() => hide(r)}
                        accessibilityRole="button"
                        accessibilityLabel="Remove from list"
                        hitSlop={10}
                        className="active:opacity-50"
                      >
                        <SymbolView name="trash" size={17} tintColor="#a8a29e" />
                      </Pressable>
                    </View>
                  )}
                </Card>
              );
            })}
          </Section>
        )}

        {tab === 'friends' && (
          <FriendsTab
            myHandle={myHandle}
            busy={busy}
            run={run}
            onSetHandle={setHandle}
            onInvite={invite}
            onRespond={respond}
            loading={loading}
          />
        )}
      </View>
    </ScrollView>
  );
}

function FriendsTab({
  myHandle,
  busy,
  run,
  onSetHandle,
  onInvite,
  onRespond,
  loading,
}: {
  myHandle: string | null;
  busy: string | null;
  run: (key: string, task: () => Promise<unknown>) => Promise<void>;
  onSetHandle: (handle: string) => Promise<boolean>;
  onInvite: (handle: string) => Promise<boolean>;
  onRespond: (id: string, status: 'accepted' | 'declined') => Promise<void>;
  loading: boolean;
}) {
  const { connections } = useSocial();
  const [handle, setHandle] = useState('');
  const [inviteHandle, setInviteHandle] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const submit = (kind: 'handle' | 'invite') => {
    const value = kind === 'handle' ? handle : inviteHandle;
    if (!HANDLE_PATTERN.test(value)) {
      setMessage('Handles are 3–24 lowercase letters, numbers or _.');
      return;
    }
    void run(kind, async () => {
      const ok = kind === 'handle' ? await onSetHandle(value) : await onInvite(value);
      setMessage(
        ok
          ? kind === 'handle'
            ? 'Handle saved.'
            : 'Invitation sent.'
          : kind === 'handle'
            ? 'Could not save that handle. Try another one.'
            : 'Could not send invitation. Check the handle or existing invitations.',
      );
      if (ok) {
        setHandle('');
        setInviteHandle('');
      }
    });
  };

  const handleInput = (value: string, onChange: (v: string) => void, placeholder: string, onSubmit: () => void) => (
    <TextInput
      value={value}
      onChangeText={(v) => onChange(v.toLowerCase().replace(/^@/, ''))}
      placeholder={placeholder}
      placeholderTextColorClassName="accent-stone-400"
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="done"
      onSubmitEditing={onSubmit}
      maxLength={24}
      className="flex-1 border border-stone-300 bg-white text-[15px] text-stone-900 font-sans"
      style={{ borderRadius: 12, paddingHorizontal: 12, height: 42 }}
    />
  );

  return (
    <View style={{ gap: 18 }}>
      <Card>
        <T weight="medium" className="text-[14px]">
          Your handle: {myHandle ? `@${myHandle}` : 'set one so friends can find you'}
        </T>
        {!myHandle && (
          <View className="flex-row" style={{ gap: 8, marginTop: 12 }}>
            {handleInput(handle, setHandle, '3–24 letters, numbers, _', () => submit('handle'))}
            <SmallButton label="Save" tone="dark" disabled={busy !== null} busy={busy === 'handle'} onPress={() => submit('handle')} />
          </View>
        )}
      </Card>

      <View className="flex-row" style={{ gap: 8 }}>
        {handleInput(inviteHandle, setInviteHandle, 'Friend’s handle', () => submit('invite'))}
        <SmallButton label="Invite" tone="dark" disabled={busy !== null} busy={busy === 'invite'} onPress={() => submit('invite')} />
      </View>
      {message && (
        <T className="text-[12px] text-stone-700" accessibilityRole="text">
          {message}
        </T>
      )}

      {connections.length === 0 && !loading && <Empty>No friends or invitations yet.</Empty>}
      {connections.map((c) => (
        <Card key={c.id} row>
          <View className="flex-1">
            <T weight="medium" className="text-[14px]">
              {c.name}
            </T>
            <T className="text-[12px] text-stone-600">
              {c.handle ? `@${c.handle} · ` : ''}
              {c.status === 'accepted' ? 'Friend' : c.incoming ? 'Invited you' : 'Invitation sent'}
            </T>
          </View>
          {c.incoming && c.status === 'pending' && (
            <View className="flex-row items-center" style={{ gap: 12 }}>
              <Pressable
                onPress={() => void run(c.id, () => onRespond(c.id, 'declined'))}
                disabled={busy !== null}
                accessibilityRole="button"
                className="active:opacity-60"
              >
                <T className="text-[12px] underline">Decline</T>
              </Pressable>
              <SmallButton
                label="Accept"
                tone="dark"
                disabled={busy !== null}
                busy={busy === c.id}
                onPress={() => void run(c.id, () => onRespond(c.id, 'accepted'))}
              />
            </View>
          )}
        </Card>
      ))}
    </View>
  );
}

function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || 'friend';
}

function requestStatusText(r: ShareRequest) {
  if (r.status === 'accepted') return r.direction === 'incoming' ? `Claimed by ${r.personName}` : 'Claim accepted';
  if (r.status === 'declined') return 'Declined';
  if (r.status === 'cancelled') return 'Cancelled';
  return r.status;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <T weight="semibold" className="text-[11px] uppercase tracking-[1.5px] text-stone-600">
        {title}
      </T>
      {children}
    </View>
  );
}

function Card({ children, row }: { children: ReactNode; row?: boolean }) {
  return (
    <View
      className={`border border-stone-200 bg-white ${row ? 'flex-row items-center' : ''}`}
      style={{ borderRadius: 18, padding: 16, gap: row ? 12 : 0 }}
    >
      {children}
    </View>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <T className="text-[13px] text-stone-600 text-center" style={{ paddingVertical: 28 }}>
      {children}
    </T>
  );
}

function SmallButton({
  label,
  onPress,
  tone,
  disabled,
  busy,
  full,
}: {
  label: string;
  onPress: () => void;
  tone: 'dark' | 'outline' | 'muted';
  disabled?: boolean;
  busy?: boolean;
  full?: boolean;
}) {
  const bg = tone === 'dark' ? 'bg-stone-900' : tone === 'muted' ? 'bg-stone-100' : 'bg-white border border-stone-300';
  const fg = tone === 'dark' ? 'text-white' : 'text-stone-800';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      className={`items-center justify-center rounded-full active:opacity-80 ${bg} ${disabled && !busy ? 'opacity-60' : ''}`}
      style={{ height: full ? 42 : 34, paddingHorizontal: 16, minWidth: 72 }}
    >
      {busy ? (
        <ActivityIndicator color={tone === 'dark' ? '#ffffff' : '#1c1917'} />
      ) : (
        <T weight="medium" className={`text-[13px] ${fg}`}>
          {label}
        </T>
      )}
    </Pressable>
  );
}
