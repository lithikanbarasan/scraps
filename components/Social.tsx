"use client";
import React, { useCallback, useState, type ReactNode } from "react";
import type { FriendPost, Ingredient } from "./types";
import { pressDark, pressOutline } from "./pressableStyles";
import { Segmented } from "./ui";

// Friends tab ("Community Pantry."), matching the iPhone app's layout and wording.

export type FriendConnection = {
  id: string; otherId: string; name: string; handle: string | null;
  status: string; incoming: boolean;
};
export type ShareRequest = {
  id: string; listingId: string; direction: "incoming" | "outgoing";
  personName: string; ingredientName: string; ingredientEmoji: string;
  quantity: string; status: string;
  /** Changes whenever the request changes, including when a friend asks for the same item again. */
  updatedAt: string;
};

type Tab = "feed" | "mine" | "requests" | "friends";

const HANDLE_PATTERN = /^[a-z0-9_]{3,24}$/;

/**
 * Finished requests the user cleared from their list. Hidden only in this browser: nothing changes in the
 * database, so the claim, the handover and the friend's view stay as they were. Keyed by id plus last
 * update, so a new request for the same item shows up again.
 */
function useHiddenRequests(userId: string) {
  const storageKey = `scraps.requests.hidden.v1.${userId}`;
  const [hidden, setHidden] = useState<Set<string>>(() => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      return new Set(Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : []);
    } catch {
      return new Set();
    }
  });
  const keyOf = (r: ShareRequest) => `${r.id}@${r.updatedAt}`;
  const isHidden = (r: ShareRequest) => hidden.has(keyOf(r));
  const hide = useCallback(
    (r: ShareRequest) => {
      setHidden((current) => {
        const next = new Set(current).add(`${r.id}@${r.updatedAt}`);
        try {
          localStorage.setItem(storageKey, JSON.stringify([...next]));
        } catch {
          // Not critical: the request just reappears after a reload.
        }
        return next;
      });
    },
    [storageKey],
  );
  return { isHidden, hide };
}

export default function Social({
  userId, myHandle, friendPosts, pantryItems, shareRequests, connections, loading, error,
  onSetHandle, onInvite, onRespond, onToggleShare, onRequestItem,
  onResolveRequest, onRefresh,
}: {
  userId: string;
  myHandle: string | null;
  friendPosts: FriendPost[];
  pantryItems: Ingredient[];
  shareRequests: ShareRequest[];
  connections: FriendConnection[];
  loading: boolean;
  error: string | null;
  onSetHandle: (handle: string) => Promise<boolean>;
  onInvite: (handle: string) => Promise<boolean>;
  onRespond: (id: string, status: "accepted" | "declined") => Promise<void>;
  onToggleShare: (id: string) => Promise<void>;
  onRequestItem: (listingId: string) => Promise<boolean>;
  onResolveRequest: (requestId: string, resolution: "accepted" | "declined" | "cancelled") => Promise<void>;
  onRefresh: () => void;
}) {
  // Until someone picks a tab, start on Friends if they have no accepted friends yet (set a handle,
  // invite someone), otherwise on Available. Derived so it updates once connections load.
  const [pickedTab, setPickedTab] = useState<Tab | null>(null);
  const hasFriends = connections.some((c) => c.status === "accepted");
  const tab: Tab = pickedTab ?? (hasFriends ? "feed" : "friends");
  const [busy, setBusy] = useState<string | null>(null);
  const { isHidden, hide } = useHiddenRequests(userId);

  const mine = friendPosts.filter((p) => p.friendName === "You");
  const available = friendPosts.filter((p) => p.friendName !== "You");
  const unshared = pantryItems.filter((i) => !i.isShared && i.daysLeft >= 0);
  const pendingListings = new Set(
    shareRequests.filter((r) => r.direction === "outgoing" && r.status === "pending").map((r) => r.listingId),
  );
  const visibleRequests = shareRequests.filter((r) => !isHidden(r));
  const incomingRequests = shareRequests.filter((r) => r.direction === "incoming" && r.status === "pending").length;
  const incomingInvites = connections.filter((c) => c.incoming && c.status === "pending").length;
  const withCount = (label: string, n: number) => (n ? `${label} · ${n}` : label);

  const run = async (key: string, task: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await task();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-5 px-6 pt-3 pb-10 text-stone-900">
      <h1 className="font-display text-[34px] leading-[1.1] tracking-[-0.01em] text-stone-900">Community Pantry.</h1>

      <Segmented
        label="Community Pantry"
        options={[
          { id: "friends", label: withCount("Friends", incomingInvites) },
          { id: "feed", label: "Available" },
          { id: "mine", label: "Mine" },
          { id: "requests", label: withCount("Requests", incomingRequests) },
        ]}
        value={tab}
        onChange={(next) => {
          setPickedTab(next);
          onRefresh();
        }}
      />

      {error && (
        <p role="alert" className="text-[13px] text-red-700">
          {error}{" "}
          <button type="button" onClick={onRefresh} className="underline">
            Retry
          </button>
        </p>
      )}
      {loading && connections.length + friendPosts.length + shareRequests.length === 0 && (
        <div className="flex justify-center py-6">
          <div className="w-6 h-6 border-2 border-stone-300 border-t-stone-900 rounded-full animate-spin" aria-label="Loading" />
        </div>
      )}

      {tab === "feed" && (
        <Section title="Available from friends">
          {available.length === 0 && !loading && <Empty>Nothing shared yet. Connect with friends to see their posts.</Empty>}
          {available.map((post) => {
            const requested = pendingListings.has(post.id);
            return (
              <Card key={post.id}>
                <div className="flex justify-between text-[12px] text-stone-600">
                  <span>{post.friendName}</span>
                  <span>{post.daysLeft <= 0 ? "Use today" : `${post.daysLeft} days left`}</span>
                </div>
                <div className="flex items-center gap-3 mt-3">
                  <span className="text-[26px]" aria-hidden>
                    {post.ingredientEmoji}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[16px] font-medium truncate">{post.ingredientName}</p>
                    <p className="text-[12px] text-stone-600">{post.quantity}</p>
                  </div>
                </div>
                <div className="mt-3.5">
                  <SmallButton
                    label={requested ? "Requested" : "Request"}
                    tone={requested ? "muted" : "dark"}
                    disabled={busy !== null || requested}
                    busy={busy === post.id}
                    onClick={() => void run(post.id, () => onRequestItem(post.id))}
                    full
                  />
                </div>
              </Card>
            );
          })}
        </Section>
      )}

      {tab === "mine" && (
        <>
          <Section title="Your active posts">
            {mine.length === 0 && !loading && <Empty>No posts yet. Share something from your pantry below.</Empty>}
            {mine.map((post) => (
              <Card key={post.id} row>
                <span className="text-[24px]" aria-hidden>
                  {post.ingredientEmoji}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-medium truncate">{post.ingredientName}</p>
                  <p className="text-[12px] text-stone-600">
                    {post.quantity} · {post.daysLeft <= 0 ? "use today" : `${post.daysLeft} days left`}
                  </p>
                </div>
                <SmallButton
                  label="Unshare"
                  tone="outline"
                  disabled={busy !== null || !post.pantryItemId}
                  busy={busy === post.id}
                  onClick={() => post.pantryItemId && void run(post.id, () => onToggleShare(post.pantryItemId!))}
                />
              </Card>
            ))}
          </Section>

          <div className="rounded-[20px] bg-stone-100 p-4">
            <h2 className="font-display text-[20px]">Share from your pantry</h2>
            <p className="text-[12px] text-stone-600 mt-1">Only friends you accept can see your posts.</p>
            {unshared.length === 0 ? (
              <p className="text-[12px] text-stone-600 mt-3.5">No unshared pantry items available.</p>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                {unshared.map((item) => (
                  <div key={item.id} className="flex items-center gap-2.5 rounded-[14px] bg-white px-3 py-2">
                    <span className="text-[18px]" aria-hidden>
                      {item.emoji}
                    </span>
                    <span className="flex-1 min-w-0 truncate text-[14px]">{item.name}</span>
                    <SmallButton
                      label="Share"
                      tone="dark"
                      disabled={busy !== null}
                      busy={busy === item.id}
                      onClick={() => void run(item.id, () => onToggleShare(item.id))}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {tab === "requests" && (
        <Section title="Requests">
          {visibleRequests.length === 0 && !loading && <Empty>No requests yet.</Empty>}
          {visibleRequests.map((r) => {
            const resolve = (resolution: "accepted" | "declined" | "cancelled") =>
              void run(r.id, () => onResolveRequest(r.id, resolution));
            return (
              <Card key={r.id}>
                <p className="text-[12px] text-stone-600">
                  {r.direction === "incoming" ? `${r.personName} requested your item` : `Requested from ${r.personName}`}
                </p>
                <p className="text-[15px] font-medium mt-2">
                  {r.ingredientEmoji} {r.ingredientName}
                  <span className="text-[12px] font-normal text-stone-600"> · {r.quantity}</span>
                </p>
                {r.status === "pending" ? (
                  r.direction === "incoming" ? (
                    <div className="flex gap-2 mt-3.5">
                      <div className="flex-1">
                        <SmallButton label="Decline" tone="outline" full disabled={busy !== null} onClick={() => resolve("declined")} />
                      </div>
                      <div className="flex-1">
                        <SmallButton
                          label={`Give to ${firstName(r.personName)}`}
                          tone="dark"
                          full
                          disabled={busy !== null}
                          busy={busy === r.id}
                          onClick={() => resolve("accepted")}
                        />
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => resolve("cancelled")}
                      disabled={busy !== null}
                      className="mt-3 text-[12px] underline disabled:opacity-50"
                    >
                      Cancel request
                    </button>
                  )
                ) : (
                  // Finished requests can be cleared from the list. Clearing only hides it in this
                  // browser; the claim and handover already happened and are not undone.
                  <div className="flex items-center justify-between mt-3">
                    <p className="text-[12px] font-semibold text-stone-700">{requestStatusText(r)}</p>
                    <button
                      type="button"
                      onClick={() => hide(r)}
                      aria-label="Remove from list"
                      title="Remove from list"
                      className={`-m-1.5 p-1.5 rounded-md text-stone-400 hover:text-stone-700 ${pressOutline}`}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </Section>
      )}

      {tab === "friends" && (
        <FriendsTab
          myHandle={myHandle}
          connections={connections}
          busy={busy}
          run={run}
          onSetHandle={onSetHandle}
          onInvite={onInvite}
          onRespond={onRespond}
          loading={loading}
        />
      )}
    </div>
  );
}

function FriendsTab({
  myHandle,
  connections,
  busy,
  run,
  onSetHandle,
  onInvite,
  onRespond,
  loading,
}: {
  myHandle: string | null;
  connections: FriendConnection[];
  busy: string | null;
  run: (key: string, task: () => Promise<unknown>) => Promise<void>;
  onSetHandle: (handle: string) => Promise<boolean>;
  onInvite: (handle: string) => Promise<boolean>;
  onRespond: (id: string, status: "accepted" | "declined") => Promise<void>;
  loading: boolean;
}) {
  const [handle, setHandle] = useState("");
  const [inviteHandle, setInviteHandle] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const submit = (kind: "handle" | "invite") => {
    const value = kind === "handle" ? handle : inviteHandle;
    if (!HANDLE_PATTERN.test(value)) {
      setMessage("Handles are 3–24 lowercase letters, numbers or _.");
      return;
    }
    void run(kind, async () => {
      const ok = kind === "handle" ? await onSetHandle(value) : await onInvite(value);
      setMessage(
        ok
          ? kind === "handle"
            ? "Handle saved."
            : "Invitation sent."
          : kind === "handle"
            ? "Could not save that handle. Try another one."
            : "Could not send invitation. Check the handle or existing invitations.",
      );
      if (ok) {
        setHandle("");
        setInviteHandle("");
      }
    });
  };

  const handleInput = (value: string, onChange: (v: string) => void, placeholder: string, label: string) => (
    <input
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value.toLowerCase().replace(/^@/, "").replace(/\s/g, ""))}
      placeholder={placeholder}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      maxLength={24}
      className="min-w-0 flex-1 h-[42px] rounded-xl border border-stone-300 bg-white px-3 text-[15px] text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-900"
    />
  );

  return (
    <div className="flex flex-col gap-[18px]">
      <Card>
        <p className="text-[14px] font-medium">Your handle: {myHandle ? `@${myHandle}` : "set one so friends can find you"}</p>
        {!myHandle && (
          <form
            className="flex gap-2 mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              submit("handle");
            }}
          >
            {handleInput(handle, setHandle, "3–24 letters, numbers, _", "Choose a handle")}
            <SmallButton label="Save" tone="dark" submit disabled={busy !== null} busy={busy === "handle"} />
          </form>
        )}
      </Card>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit("invite");
        }}
      >
        {handleInput(inviteHandle, setInviteHandle, "Friend’s handle", "Friend's handle")}
        <SmallButton label="Invite" tone="dark" submit disabled={busy !== null} busy={busy === "invite"} />
      </form>
      {message && (
        <p role="status" className="text-[12px] text-stone-700">
          {message}
        </p>
      )}

      {connections.length === 0 && !loading && <Empty>No friends or invitations yet.</Empty>}
      {connections.map((c) => (
        <Card key={c.id} row>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-medium">{c.name}</p>
            <p className="text-[12px] text-stone-600">
              {c.handle ? `@${c.handle} · ` : ""}
              {c.status === "accepted" ? "Friend" : c.incoming ? "Invited you" : "Invitation sent"}
            </p>
          </div>
          {c.incoming && c.status === "pending" && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void run(c.id, () => onRespond(c.id, "declined"))}
                disabled={busy !== null}
                className="text-[12px] underline disabled:opacity-50"
              >
                Decline
              </button>
              <SmallButton
                label="Accept"
                tone="dark"
                disabled={busy !== null}
                busy={busy === c.id}
                onClick={() => void run(c.id, () => onRespond(c.id, "accepted"))}
              />
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || "friend";
}

function requestStatusText(r: ShareRequest) {
  if (r.status === "accepted") return r.direction === "incoming" ? `Claimed by ${r.personName}` : "Claim accepted";
  if (r.status === "declined") return "Declined";
  if (r.status === "cancelled") return "Cancelled";
  return r.status;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[11px] uppercase tracking-[0.14em] font-semibold text-stone-600">{title}</h2>
      {children}
    </section>
  );
}

function Card({ children, row }: { children: ReactNode; row?: boolean }) {
  return (
    <div className={`rounded-[18px] border border-stone-200 bg-white p-4 ${row ? "flex items-center gap-3" : ""}`}>{children}</div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-stone-600 text-center py-7">{children}</p>;
}

function SmallButton({
  label,
  onClick,
  tone,
  disabled,
  busy,
  full,
  submit,
}: {
  label: string;
  onClick?: () => void;
  tone: "dark" | "outline" | "muted";
  disabled?: boolean;
  busy?: boolean;
  full?: boolean;
  submit?: boolean;
}) {
  const look =
    tone === "dark"
      ? `bg-stone-900 text-white ${pressDark}`
      : tone === "muted"
        ? "bg-stone-100 text-stone-800"
        : `bg-white border border-stone-300 text-stone-800 ${pressOutline}`;
  return (
    <button
      type={submit ? "submit" : "button"}
      onClick={onClick}
      disabled={disabled}
      aria-busy={busy || undefined}
      className={`inline-flex items-center justify-center rounded-full px-4 min-w-[72px] text-[13px] font-medium whitespace-nowrap ${
        full ? "w-full h-[42px]" : "h-[34px]"
      } ${look} ${disabled && !busy ? "opacity-60" : ""}`}
    >
      {busy ? (
        <span className={`w-4 h-4 border-2 rounded-full animate-spin ${tone === "dark" ? "border-white/40 border-t-white" : "border-stone-300 border-t-stone-900"}`} />
      ) : (
        label
      )}
    </button>
  );
}

function TrashIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6.5 7l1 12a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}
