"use client";

import type { ReactNode } from "react";
import { pressFlat } from "./pressableStyles";

// Same five tabs, labels and order as the iPhone app.
export type ShellTab = "pantry" | "recipes" | "add" | "social" | "profile";

const TABS: { id: ShellTab; label: string }[] = [
  { id: "pantry", label: "Pantry" },
  { id: "recipes", label: "Cook" },
  { id: "add", label: "Add" },
  { id: "social", label: "Friends" },
  { id: "profile", label: "Profile" },
];

// Monoline icons: 1.5 stroke, neutral, consistent geometry
function TabIcon({ id, active }: { id: ShellTab; active: boolean }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: active ? "#0c0a09" : "#a8a29e",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (id) {
    case "pantry":
      return (
        <svg {...common}>
          <path d="M8 9V7.5a4 4 0 018 0V9" />
          <path d="M5 10h14l-1.5 10a2 2 0 01-2 1.5H8.5a2 2 0 01-2-1.5L5 10z" />
        </svg>
      );
    case "recipes":
      return (
        <svg {...common}>
          <path d="M8 4v15" />
          <path d="M6 4v4M8 4v4M10 4v4" />
          <path d="M17 4l5 15" />
          <path d="M17 4l3 4v7l-3 4" />
        </svg>
      );
    case "add":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <line x1="12" y1="8.5" x2="12" y2="15.5" />
          <line x1="8.5" y1="12" x2="15.5" y2="12" />
        </svg>
      );
    case "social":
      return (
        <svg {...common}>
          <circle cx="9" cy="9" r="3" />
          <path d="M3 19c0-3 2.7-5 6-5s6 2 6 5" />
          <circle cx="17" cy="8" r="2.5" />
          <path d="M15 14c2.5 0 5 1.5 5 4" />
        </svg>
      );
    case "profile":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="10" r="3" />
          <path d="M6.5 18.2c1.2-2 3.2-3.2 5.5-3.2s4.3 1.2 5.5 3.2" />
        </svg>
      );
  }
}

/**
 * The phone frame every screen sits in, signed in or guest: island, "Scraps" title,
 * scrolling content, and the labelled tab bar (with a badge on Friends), like the iPhone app.
 */
export default function PhoneShell({
  activeTab,
  onTabChange,
  friendsBadge = 0,
  overlay,
  children,
}: {
  activeTab: ShellTab;
  onTabChange: (tab: ShellTab) => void;
  /** Invites and item requests waiting on the user. Hidden at zero. */
  friendsBadge?: number;
  /** Sheets that cover the whole frame. */
  overlay?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      {/* Font loading: Playfair (display serif) + Inter (body sans) */}
      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Inter:wght@400;500;600&display=swap");
        .font-display {
          font-family: "Playfair Display", Georgia, serif;
          font-feature-settings: "ss01";
        }
        .font-sans-i {
          font-family: "Inter", system-ui, sans-serif;
        }
      `}</style>

      <div className="min-h-screen bg-stone-200 flex items-start justify-center py-6 px-4 font-sans-i">
        {/* Phone frame, fixed height so the tab bar stays at the bottom of the screen */}
        <div className="relative w-full max-w-sm bg-white rounded-[44px] border border-stone-300 overflow-hidden shadow-2xl flex flex-col h-[812px] max-h-[calc(100vh-48px)]">
          {overlay}

          <header className="shrink-0 bg-white">
            <div className="flex justify-center pt-3 pb-2" aria-hidden>
              <div className="h-[31px] w-[126px] rounded-[20px] bg-stone-900 shadow-inner shadow-black/15" />
            </div>
            <h1 className="text-center font-display text-[30px] font-semibold tracking-[-0.02em] text-stone-900 leading-snug pb-3 pt-0.5">
              Scraps
            </h1>
          </header>

          {/* Screen content, scrolls; nav stays pinned to the frame bottom */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain pb-[96px]">{children}</div>

          <nav aria-label="Scraps" className="absolute bottom-0 left-0 right-0 z-30 bg-white border-t border-stone-100">
            <div className="flex items-center px-2 pt-2">
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                const badge = tab.id === "social" && friendsBadge > 0 ? (friendsBadge > 9 ? "9+" : String(friendsBadge)) : null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    aria-current={active ? "page" : undefined}
                    aria-label={badge ? `${tab.label}, ${badge} waiting` : tab.label}
                    className={`relative flex-1 flex flex-col items-center gap-0.5 py-1 rounded-xl ${pressFlat}`}
                  >
                    <TabIcon id={tab.id} active={active} />
                    <span className={`text-[10px] font-medium ${active ? "text-stone-900" : "text-stone-400"}`}>
                      {tab.label}
                    </span>
                    {badge && (
                      <span className="absolute top-0 left-1/2 ml-2 min-w-[17px] h-[17px] px-[5px] rounded-full bg-red-500 text-white text-[10px] font-bold leading-none flex items-center justify-center tabular-nums ring-2 ring-white">
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {/* Home indicator */}
            <div className="flex justify-center pt-1 pb-2">
              <div className="w-32 h-[3px] rounded-full bg-stone-900/80" />
            </div>
          </nav>
        </div>
      </div>
    </>
  );
}
