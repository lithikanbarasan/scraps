"use client";

import Link from "next/link";
import { pressFlat } from "./pressableStyles";

/** Privacy Policy · Support links, shown on sign-in and Profile like the iPhone app. */
export function LegalLinks() {
  return (
    <div className="flex items-center justify-center gap-3.5 py-2 text-[12px]">
      <Link href="/privacy" className="text-stone-500 underline underline-offset-2 hover:text-stone-900">
        Privacy Policy
      </Link>
      <span className="text-stone-300" aria-hidden>
        ·
      </span>
      <Link href="/support" className="text-stone-500 underline underline-offset-2 hover:text-stone-900">
        Support
      </Link>
    </div>
  );
}

export function GuestBanner({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="mx-6 mt-1 mb-1 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 flex items-center gap-3">
      <p className="flex-1 text-[12px] leading-[17px] text-stone-600">
        Guest mode · Your pantry is saved only in this browser.
      </p>
      <button type="button" onClick={onSignIn} className={`text-[12px] font-semibold text-stone-900 underline ${pressFlat}`}>
        Sign in
      </button>
    </div>
  );
}

/** Pill-style segmented switch (Manual | Scan, For you | Saved | Cooked, Friends tabs), like the app. */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: V; label: string }[];
  value: V;
  onChange: (next: V) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-full bg-stone-100 p-[5px]">
      {options.map(({ id, label: optionLabel }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`flex-1 h-10 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors ${
              active ? "bg-white text-stone-900 shadow-[0_2px_6px_rgba(28,25,23,0.08)]" : "text-stone-500 hover:text-stone-800"
            }`}
          >
            {optionLabel}
          </button>
        );
      })}
    </div>
  );
}
