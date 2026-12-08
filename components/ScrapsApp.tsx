"use client";
import React, { useMemo, useState, useEffect } from "react";
import type { Session } from "@supabase/supabase-js";
import PantryDashboard from "./PantryDashboard";
import AddIngredient from "./AddIngredient";
import Recipes from "./Recipes";
import Social, { type FriendConnection, type ShareRequest } from "./Social";
import Profile from "./Profile";
import PhoneShell from "./PhoneShell";
import EditProfileSheet from "./EditProfileSheet";
import AuthScreen from "./AuthScreen";
import CompleteProfileScreen from "./CompleteProfileScreen";
import { pressFlat } from "./pressableStyles";
import GuestApp from "./GuestApp";
import {
  Ingredient,
  FriendPost,
  UserProfile,
} from "./types";
import { getDaysLeft, getUrgency } from "./ingredientUtils";
import { initialsFromFullName } from "./profileInitials";

import { createClient } from "../lib/supabase/client";
import {
  ingredientToPantryInsert,
  ingredientToPantryUpdate,
  pantryRowToIngredient,
} from "../lib/pantryItems";
import type { Database } from "../lib/supabase/database.types";

type Tab = "pantry" | "add" | "recipes" | "social" | "profile";
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

function profileHasRealName(row: ProfileRow | null): boolean {
  return Boolean(row?.first_name?.trim() && row?.last_name?.trim());
}

function toUserProfile(row: ProfileRow, email: string): UserProfile {
  const firstName = row.first_name!.trim();
  const lastName = row.last_name!.trim();
  return {
    firstName,
    lastName,
    initials: initialsFromFullName(`${firstName} ${lastName}`),
    email,
    savedThisMonth: 0,
    ingredientsRescued: 0,
    co2Saved: 0,
    mealsCooked: 0,
  };
}

export default function ScrapsApp() {
  const supabase = useMemo(() => createClient(), []);

  const [session, setSession] = useState<Session | null>(null);
  const [guest, setGuest] = useState(false); 
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("pantry");
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loadingPantry, setLoadingPantry] = useState(true);
  const [pantryError, setPantryError] = useState<string | null>(null);
  const [savingPantry, setSavingPantry] = useState(false);
  const [pantryReloadKey, setPantryReloadKey] = useState(0);
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [connections, setConnections] = useState<FriendConnection[]>([]);
  const [friendPosts, setFriendPosts] = useState<FriendPost[]>([]);
  const [shareRequests, setShareRequests] = useState<ShareRequest[]>([]);
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [socialReloadKey, setSocialReloadKey] = useState(0);
  const refreshSocial = () => setSocialReloadKey(k => k + 1);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      if (!mounted) return;
      setSession(currentSession);
      setLoadingAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoadingAuth(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    async function loadProfile() {
      if (!session) {
        setProfile(null);
        setLoadingProfile(false);
        setProfileError(null);
        return;
      }
      setLoadingProfile(true);
      setProfileError(null);
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .maybeSingle();
      if (error) {
        console.error("Failed to load profile:", error);
        setProfileError("We couldn’t load your profile. Please refresh and try again.");
        setProfile(null);
      } else {
        setProfile(data);
      }
      setLoadingProfile(false);
    }

    void loadProfile();
  }, [session, supabase]);

  // RLS scopes this query to the authenticated user's user_id.
  useEffect(() => {
    async function loadPantry() {
      if (!session) {
        setIngredients([]);
        setLoadingPantry(false);
        return;
      }

      setLoadingPantry(true);
      setPantryError(null);
      const { data, error } = await supabase
        .from("pantry_items")
        .select("*")
        .eq("user_id", session.user.id)
        .order("expires_on", { ascending: true });

      if (error) {
        console.error("Failed to load pantry:", error);
        setPantryError("We couldn’t load your pantry. Please try refreshing.");
        setLoadingPantry(false);
        return;
      }

      const { data: ownListings, error: listingError } = await supabase.from("share_listings")
        .select("pantry_item_id").eq("owner_id", session.user.id).eq("status", "active");
      if (listingError) setSocialError("Could not load sharing status.");
      const sharedIds = new Set((ownListings ?? []).map(l => l.pantry_item_id));
      setIngredients((data ?? []).map(row => ({ ...pantryRowToIngredient(row), isShared: sharedIds.has(row.id) })));
      setLoadingPantry(false);
    }

    loadPantry();
  }, [pantryReloadKey, session, supabase]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    async function loadSocial() {
      setSocialLoading(true);
      setSocialError(null);
      const uid = session!.user.id;
      const [friendsResult, listingsResult, requestsResult] = await Promise.all([
        supabase.from("friendships").select("*").or(`requester_id.eq.${uid},addressee_id.eq.${uid}`),
        supabase.from("share_listings").select("*").eq("status", "active"),
        supabase.from("exchange_requests").select("*").order("created_at", { ascending: false }),
      ]);
      if (cancelled) return;
      if (friendsResult.error || listingsResult.error || requestsResult.error) {
        setSocialError("Could not load your friends and shared food. Check that the social migration is applied.");
        setSocialLoading(false);
        return;
      }
      const friends = friendsResult.data ?? [];
      const listings = listingsResult.data ?? [];
      const requests = requestsResult.data ?? [];
      const peopleIds = [...new Set([
        ...friends.map(f => f.requester_id === uid ? f.addressee_id : f.requester_id),
        ...requests.map(r => r.owner_id === uid ? r.requester_id : r.owner_id),
      ])];
      const itemIds = listings.map(l => l.pantry_item_id);
      const [peopleResult, itemsResult] = await Promise.all([
        peopleIds.length ? supabase.from("profiles").select("id,first_name,last_name,handle").in("id", peopleIds) : Promise.resolve({ data: [], error: null }),
        itemIds.length ? supabase.from("pantry_items").select("*").in("id", itemIds) : Promise.resolve({ data: [], error: null }),
      ]);
      if (cancelled) return;
      if (peopleResult.error || itemsResult.error) {
        setSocialError("Could not load shared items.");
        setSocialLoading(false);
        return;
      }
      const people = new Map((peopleResult.data ?? []).map(p => [p.id, p]));
      const items = new Map((itemsResult.data ?? []).map(i => [i.id, i]));
      setConnections(friends.filter(f => f.status !== "declined").map(f => {
        const otherId = f.requester_id === uid ? f.addressee_id : f.requester_id;
        const person = people.get(otherId);
        return { id: f.id, otherId, name: [person?.first_name, person?.last_name].filter(Boolean).join(" ") || "Friend", handle: person?.handle ?? null, status: f.status, incoming: f.addressee_id === uid };
      }));
      setShareRequests(requests.map(r => {
        const otherId = r.owner_id === uid ? r.requester_id : r.owner_id;
        const person = people.get(otherId);
        return {
          id: r.id, listingId: r.listing_id, direction: r.owner_id === uid ? "incoming" as const : "outgoing" as const,
          personName: [person?.first_name, person?.last_name].filter(Boolean).join(" ") || "Friend",
          ingredientName: r.ingredient_name, ingredientEmoji: r.ingredient_emoji,
          quantity: r.quantity, status: r.status, updatedAt: r.updated_at,
        };
      }));
      setFriendPosts(listings.flatMap(l => {
        const row = items.get(l.pantry_item_id);
        if (!row || row.expires_on < new Date().toISOString().slice(0, 10)) return [];
        const person = people.get(l.owner_id);
        const ingredient = pantryRowToIngredient(row);
        const name = l.owner_id === uid ? "You" : [person?.first_name, person?.last_name].filter(Boolean).join(" ") || "Friend";
        return [{ id: l.id, pantryItemId: l.pantry_item_id, friendName: name, friendInitials: initialsFromFullName(name), ingredientName: row.name, ingredientEmoji: row.emoji, daysLeft: ingredient.daysLeft, urgency: ingredient.urgency, quantity: `${row.count} ${row.unit}`, isAutoShared: false, requested: false }];
      }));
      const activeOwn = new Set(listings.filter(l => l.owner_id === uid).map(l => l.pantry_item_id));
      setIngredients(prev => prev.map(i => ({ ...i, isShared: activeOwn.has(i.id) })));
      setSocialLoading(false);
    }
    void loadSocial();
    return () => { cancelled = true; };
  }, [session, socialReloadKey, supabase]);

  // Other accounts do not share this browser's React state. Refresh the social
  // feed while it is open so incoming invitations and listings appear promptly.
  useEffect(() => {
    if (!session || activeTab !== "social") return;
    const timer = window.setInterval(refreshSocial, 8000);
    const onFocus = () => refreshSocial();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [session, activeTab]);

  const handleAddIngredient = async (
    newIng: Ingredient,
    options?: { stayOnAddTab?: boolean }
  ) => {
    setSavingPantry(true);
    setPantryError(null);
    const { data, error } = await supabase
      .from("pantry_items")
      .insert(ingredientToPantryInsert(newIng))
      .select()
      .single();
    setSavingPantry(false);

    if (error || !data) {
      console.error("Failed to save ingredient:", error);
      setPantryError("We couldn’t save that pantry item. Please try again.");
      throw error ?? new Error("Pantry item was not returned after saving.");
    }

    setIngredients((prev) =>
      [...prev, pantryRowToIngredient(data)].sort((a, b) => a.daysLeft - b.daysLeft)
    );
    if (!options?.stayOnAddTab) {
      setTimeout(() => setActiveTab("pantry"), 1200);
    }
  };

  const handleRemoveIngredient = async (id: string) => {
    setSavingPantry(true);
    setPantryError(null);
    const { error } = await supabase.from("pantry_items").delete().eq("id", id);
    setSavingPantry(false);
    if (error) {
      console.error("Failed to delete ingredient:", error);
      setPantryError("We couldn’t remove that pantry item. Please try again.");
      return false;
    }
    setIngredients((prev) => prev.filter((ing) => ing.id !== id));
    refreshSocial();
    return true;
  };

  const handleToggleShare = async (id: string) => {
    if (!session) return;
    const current = ingredients.find(i => i.id === id);
    if (!current) return;
    setSavingPantry(true);
    let error: { message: string } | null = null;
    if (current.isShared) {
      // Resolve by pantry ID so equal-name items remain distinct.
      const { data, error: lookupError } = await supabase.from("share_listings")
        .select("id").eq("pantry_item_id", id).eq("owner_id", session.user.id)
        .eq("status", "active").maybeSingle();
      if (lookupError) error = lookupError;
      else if (data) {
        const result = await supabase.rpc("close_share_listing", { target_listing_id: data.id });
        error = result.error;
      } else error = { message: "Listing not found" };
    } else {
      const result = await supabase.from("share_listings").insert({ pantry_item_id: id, owner_id: session.user.id });
      error = result.error;
    }
    setSavingPantry(false);
    if (error) {
      console.error("Failed to change sharing:", error);
      setPantryError("Could not change sharing. Please try again.");
      return;
    }
    setIngredients(prev => prev.map(i => i.id === id ? { ...i, isShared: !current.isShared } : i));
    refreshSocial();
  };

  const requestItem = async (listingId: string) => {
    const { error } = await supabase.rpc("request_share_listing", { target_listing_id: listingId });
    if (error) { setSocialError(error.message); return false; }
    refreshSocial();
    return true;
  };

  const resolveItemRequest = async (requestId: string, resolution: "accepted" | "declined" | "cancelled") => {
    const { error } = await supabase.rpc("resolve_share_request", { target_request_id: requestId, resolution });
    if (error) { setSocialError(error.message); return; }
    refreshSocial();
  };

  const setHandle = async (handle: string) => {
    if (!session || !/^[a-z0-9_]{3,24}$/.test(handle)) return false;
    const { data, error } = await supabase.from("profiles").update({ handle }).eq("id", session.user.id).select().single();
    if (error || !data) return false;
    setProfile(data);
    return true;
  };

  const inviteFriend = async (handle: string) => {
    if (!session) return false;
    const { data, error } = await supabase.rpc("find_profile_by_handle", { lookup_handle: handle });
    if (error || !data?.[0]) return false;
    const result = await supabase.from("friendships").insert({ requester_id: session.user.id, addressee_id: data[0].id });
    if (result.error) return false;
    refreshSocial();
    return true;
  };

  const respondToFriend = async (id: string, status: "accepted" | "declined") => {
    if (!session) return;
    const { error } = await supabase.from("friendships").update({ status }).eq("id", id).eq("addressee_id", session.user.id);
    if (error) setSocialError("Could not respond to the invitation.");
    else refreshSocial();
  };

  const handleUpdateIngredient = async (
    id: string,
    updates: Partial<Ingredient>
  ) => {
    const current = ingredients.find((ingredient) => ingredient.id === id);
    if (!current) return false;
    if (updates.count !== undefined && updates.count <= 0) return handleRemoveIngredient(id);

    const next = { ...current, ...updates };
    if (updates.count !== undefined && current.count !== updates.count) {
      next.estimatedValue = current.count > 0
        ? current.estimatedValue * (updates.count / current.count)
        : current.estimatedValue;
    }
    if (updates.expiryDate !== undefined) {
      next.daysLeft = getDaysLeft(updates.expiryDate);
      next.urgency = getUrgency(next.daysLeft);
    }

    setSavingPantry(true);
    setPantryError(null);
    const { data, error } = await supabase
      .from("pantry_items")
      .update(ingredientToPantryUpdate(next))
      .eq("id", id)
      .select()
      .single();
    setSavingPantry(false);
    if (error || !data) {
      console.error("Failed to update ingredient:", error);
      setPantryError("We couldn’t update that pantry item. Please try again.");
      return false;
    }

    const saved = { ...pantryRowToIngredient(data), isShared: current.isShared };
    setIngredients((prev) =>
      prev.map((ingredient) => ingredient.id === id ? saved : ingredient)
        .sort((a, b) => a.daysLeft - b.daysLeft)
    );
    return true;
  };

  /** Saves name and handle together. Returns an error message, or null when saved. */
  const saveProfile = async (next: { firstName: string; lastName: string; handle: string }): Promise<string | null> => {
    if (!session) return "We couldn’t save your profile. Please try again.";
    const firstName = next.firstName.trim();
    const lastName = next.lastName.trim();
    const handle = next.handle.trim().toLowerCase().replace(/^@/, "");
    if (!firstName || !lastName) return "Enter both your first and last name.";
    const handleChanged = handle !== (profile?.handle ?? "");
    if (handleChanged && !/^[a-z0-9_]{3,24}$/.test(handle)) return "Handles are 3–24 lowercase letters, numbers or _.";

    const { data, error } = await supabase
      .from("profiles")
      .update({
        first_name: firstName,
        last_name: lastName,
        ...(handleChanged ? { handle } : {}),
      })
      .eq("id", session.user.id)
      .select()
      .single();

    // 23505 = the unique index on handles: someone else already has it.
    if (error?.code === "23505") return "That handle is taken. Try another one.";
    if (error || !data) {
      console.error("Failed to save profile:", error);
      return "We couldn’t save your profile. Please try again.";
    }
    setProfile(data);
    return null;
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setPantryError("We couldn’t sign you out. Please try again.");
      return;
    }
    clearSignedInState();
  };

  // Returns an error message, or null once the account is gone and the user is signed out.
  const handleDeleteAccount = async (): Promise<string | null> => {
    const { error } = await supabase.rpc("delete_own_account");
    if (error) {
      console.error("Failed to delete account:", error);
      return "We couldn’t delete your account. Please try again.";
    }
    // The user no longer exists on the server, so only clear the local session.
    await supabase.auth.signOut({ scope: "local" });
    clearSignedInState();
    return null;
  };

  function clearSignedInState() {
    setIngredients([]);
    setProfile(null);
    setConnections([]);
    setFriendPosts([]);
    setShareRequests([]);
    setProfileEditOpen(false);
    setActiveTab("pantry");
  }

  if (loadingAuth) {
    return (
      <main className="min-h-screen bg-stone-200 flex items-center justify-center font-sans">
        <p className="text-[13px] text-stone-600">Loading Scraps…</p>
      </main>
    );
  }

  if (!session) {
    if (guest) {
      return <GuestApp onExit={() => setGuest(false)} />;
    }
  
    return (
      <AuthScreen
        supabase={supabase}
        onGuest={() => setGuest(true)}
      />
    );
  }

  if (loadingProfile) {
    return (
      <main className="min-h-screen bg-stone-200 flex items-center justify-center font-sans">
        <p className="text-[13px] text-stone-600">Loading your profile…</p>
      </main>
    );
  }

  if (profileError) {
    return (
      <main className="min-h-screen bg-stone-200 flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-sm rounded-[28px] bg-white border border-stone-300 shadow-2xl p-7 text-center">
          <p className="text-[13px] text-red-600" role="alert">{profileError}</p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className={`mt-5 text-[13px] text-stone-600 ${pressFlat}`}
          >
            Sign out
          </button>
        </div>
      </main>
    );
  }

  if (!profileHasRealName(profile)) {
    return (
      <CompleteProfileScreen
        email={session.user.email ?? ""}
        onSave={async (firstName, lastName) =>
          (await saveProfile({ firstName, lastName, handle: profile?.handle ?? "" })) === null
        }
      />
    );
  }

  const userProfile = toUserProfile(profile!, session.user.email ?? "");
  // Invites and item requests waiting on the user, like the app's Friends badge.
  const friendsBadge =
    connections.filter((c) => c.incoming && c.status === "pending").length +
    shareRequests.filter((r) => r.direction === "incoming" && r.status === "pending").length;

  return (
    <PhoneShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      friendsBadge={friendsBadge}
      overlay={
        <EditProfileSheet
          key={
            profileEditOpen
              ? `open-${userProfile.firstName}-${userProfile.lastName}-${profile?.handle ?? ""}`
              : "closed"
          }
          open={profileEditOpen}
          onClose={() => setProfileEditOpen(false)}
          firstName={userProfile.firstName}
          lastName={userProfile.lastName}
          handle={profile?.handle ?? ""}
          email={userProfile.email}
          onSave={saveProfile}
        />
      }
    >
      {activeTab === "pantry" && (
        <PantryDashboard
          ingredients={ingredients}
          userFirstName={userProfile.firstName}
          loading={loadingPantry}
          error={pantryError}
          saving={savingPantry}
          onRetry={() => setPantryReloadKey((current) => current + 1)}
          onToggleShare={handleToggleShare}
          onUpdateIngredient={handleUpdateIngredient}
          onRemoveIngredient={handleRemoveIngredient}
        />
      )}
      {activeTab === "add" && <AddIngredient onAdd={handleAddIngredient} />}
      <div className={activeTab === "recipes" ? "block" : "hidden"}>
        <Recipes pantryIngredients={ingredients} ready={!loadingPantry} />
      </div>
      {activeTab === "social" && (
        <Social
          userId={session.user.id}
          myHandle={profile?.handle ?? null}
          friendPosts={friendPosts}
          pantryItems={ingredients}
          shareRequests={shareRequests}
          connections={connections}
          loading={socialLoading}
          error={socialError}
          onSetHandle={setHandle}
          onInvite={inviteFriend}
          onRespond={respondToFriend}
          onToggleShare={handleToggleShare}
          onRequestItem={requestItem}
          onResolveRequest={resolveItemRequest}
          onRefresh={refreshSocial}
        />
      )}
      {activeTab === "profile" && (
        <Profile
          profile={userProfile}
          handle={profile?.handle ?? null}
          onEditProfile={() => setProfileEditOpen(true)}
          onSignOut={handleSignOut}
          onDeleteAccount={handleDeleteAccount}
        />
      )}
    </PhoneShell>
  );
}
