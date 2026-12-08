"use client";

import { useEffect, useRef, useState } from "react";
import AddIngredient from "./AddIngredient";
import PantryDashboard from "./PantryDashboard";
import PhoneShell, { type ShellTab } from "./PhoneShell";
import { GuestProfile } from "./Profile";
import Recipes from "./Recipes";
import { GuestBanner } from "./ui";
import { pressDark } from "./pressableStyles";
import { getDaysLeft, getUrgency } from "./ingredientUtils";
import type { Ingredient } from "./types";

const STORAGE_KEY = "scraps.guest.pantry.v1";

function refresh(item: Ingredient): Ingredient {
  const daysLeft = getDaysLeft(item.expiryDate);

  return {
    ...item,
    daysLeft,
    urgency: getUrgency(daysLeft),
    isShared: false,
    autoShared: false,
  };
}

function isIngredient(value: unknown): value is Ingredient {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;

  return (
    ["id", "name", "quantity", "unit", "expiryDate", "emoji"].every(
      (key) => typeof item[key] === "string"
    ) &&
    typeof item.count === "number" &&
    Number.isFinite(item.count) &&
    item.count > 0 &&
    typeof item.estimatedValue === "number" &&
    Number.isFinite(item.estimatedValue) &&
    Number.isFinite(Date.parse(item.expiryDate as string))
  );
}

export default function GuestApp({ onExit }: { onExit: () => void }) {
  const [tab, setTab] = useState<ShellTab>("pantry");
  const [items, setItems] = useState<Ingredient[]>([]);
  const itemsRef = useRef<Ingredient[]>([]);
  const storageLoaded = useRef(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const parsed: unknown = stored ? JSON.parse(stored) : [];

      if (!Array.isArray(parsed) || !parsed.every(isIngredient)) {
        throw new Error("Invalid guest pantry");
      }

      itemsRef.current = parsed.map(refresh);
      setItems(itemsRef.current);
      storageLoaded.current = true;
    } catch {
      setError(
        "Could not read your guest pantry. Your saved data has not been changed. Please reload or try another browser."
      );
    }

    setReady(true);
  }, []);

  useEffect(() => {
    const updateDates = () => {
      itemsRef.current = itemsRef.current.map(refresh);
      setItems(itemsRef.current);
    };

    window.addEventListener("focus", updateDates);
    const timer = window.setInterval(updateDates, 60_000);

    return () => {
      window.removeEventListener("focus", updateDates);
      window.clearInterval(timer);
    };
  }, []);

  function save(next: Ingredient[]): boolean {
    if (!storageLoaded.current) {
      setError(
        "Reload the page before making changes. Your saved pantry could not be read."
      );
      return false;
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      itemsRef.current = next;
      setItems(next);
      setError(null);
      return true;
    } catch {
      setError(
        "Your browser could not save this change. Enable site storage or free some browser storage and try again."
      );
      return false;
    }
  }

  async function add(
    item: Ingredient,
    options?: { stayOnAddTab?: boolean }
  ) {
    const next = [
      ...itemsRef.current,
      refresh({ ...item, id: crypto.randomUUID() }),
    ];

    if (!save(next)) {
      throw new Error("Could not save guest pantry.");
    }

    if (!options?.stayOnAddTab) {
      setTab("pantry");
    }
  }

  async function remove(id: string) {
    return save(itemsRef.current.filter((item) => item.id !== id));
  }

  async function update(
    id: string,
    changes: Partial<Ingredient>
  ) {
    const current = itemsRef.current.find((item) => item.id === id);

    if (!current) return false;

    if (changes.count !== undefined && changes.count <= 0) {
      return remove(id);
    }

    const next = { ...current, ...changes, id: current.id };

    if (changes.count !== undefined) {
      next.estimatedValue =
        (current.estimatedValue * changes.count) / current.count;
      next.quantity = String(changes.count);
    }

    return save(
      itemsRef.current.map((item) =>
        item.id === id ? refresh(next) : item
      )
    );
  }

  async function promptForAccount() {
    setTab("social");
  }

  return (
    <PhoneShell activeTab={tab} onTabChange={setTab}>
      {(tab === "pantry" || tab === "add") && <GuestBanner onSignIn={onExit} />}

      {error && (
        <p role="alert" className="px-6 pt-3 text-[12px] text-red-700">
          {error}
        </p>
      )}

      {tab === "pantry" && (
        <PantryDashboard
          ingredients={items}
          userFirstName="guest"
          loading={!ready}
          error={null}
          saving={false}
          onRetry={() => window.location.reload()}
          onToggleShare={promptForAccount}
          onUpdateIngredient={update}
          onRemoveIngredient={remove}
          canShare={false}
        />
      )}

      {tab === "add" && ready && <AddIngredient onAdd={add} />}

      {ready && (
        <div hidden={tab !== "recipes"}>
          <Recipes pantryIngredients={items} />
        </div>
      )}

      {tab === "social" && (
        <div className="flex flex-col gap-4 px-6 pt-3 pb-10">
          <h1 className="font-display text-[34px] leading-[1.1] tracking-[-0.01em] text-stone-900">Share with friends.</h1>
          <p className="text-[13px] text-stone-500 leading-[20px]">
            Sign in or create an account to add friends, share items, and request food.
          </p>
          <button
            type="button"
            onClick={onExit}
            className={`mt-2 w-full min-h-12 rounded-full text-[13px] font-medium bg-stone-900 text-white ${pressDark}`}
          >
            Sign in / Sign up
          </button>
        </div>
      )}

      {tab === "profile" && <GuestProfile onSignIn={onExit} />}
    </PhoneShell>
  );
}