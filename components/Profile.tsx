"use client";

import React, { useState } from "react";
import type { UserProfile } from "./types";
import { pressDark, pressOutline } from "./pressableStyles";
import { LegalLinks } from "./ui";

const primaryButton = `w-full min-h-12 rounded-full text-[13px] font-medium bg-stone-900 text-white ${pressDark}`;
const outlineButton = `w-full min-h-12 rounded-full text-[13px] font-medium border border-stone-300 bg-white text-stone-700 disabled:opacity-50 ${pressOutline}`;
const dangerButton = `w-full min-h-12 rounded-full text-[13px] font-medium border border-red-200 bg-red-50 text-red-700 disabled:opacity-50 ${pressOutline}`;

export default function Profile({
  profile,
  handle,
  onEditProfile,
  onSignOut,
  onDeleteAccount,
}: {
  profile: UserProfile;
  handle: string | null;
  onEditProfile: () => void;
  onSignOut: () => Promise<void>;
  onDeleteAccount: () => Promise<string | null>;
}) {
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const closeDelete = () => {
    if (deleting) return;
    setDeleteOpen(false);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    const error = await onDeleteAccount();
    // On success this component unmounts as the app returns to the sign-in screen.
    if (error) {
      setDeleteError(error);
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-7 px-6 pt-3 pb-10">
      <div>
        <h1 className="font-display text-[34px] leading-[1.1] tracking-[-0.01em] text-stone-900">
          Hi, {profile.firstName}.
        </h1>
        <p className="text-[13px] text-stone-500 mt-3">Your account.</p>
      </div>

      <button
        type="button"
        onClick={onEditProfile}
        aria-label="Edit profile"
        className={`w-full text-left border border-stone-200 rounded-2xl p-4 flex items-center gap-4 hover:bg-stone-50 ${pressOutline}`}
      >
        <span className="w-12 h-12 shrink-0 rounded-full bg-stone-100 flex items-center justify-center text-sm font-semibold text-stone-600 border border-stone-200">
          {profile.initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-stone-900 truncate">
            {profile.firstName} {profile.lastName}
          </span>
          {handle && <span className="block text-[12px] text-stone-500 truncate mt-0.5">@{handle}</span>}
          <span className="block text-[12px] text-stone-500 break-all mt-0.5">{profile.email}</span>
        </span>
        <span className="text-[13px] font-medium text-stone-500">Edit</span>
      </button>

      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => setSignOutOpen(true)} disabled={deleting} className={outlineButton}>
          Sign out
        </button>
        <button type="button" onClick={() => setDeleteOpen(true)} disabled={deleting} className={dangerButton}>
          {deleting ? "Deleting…" : "Delete account"}
        </button>
      </div>

      <LegalLinks />

      {deleteOpen && (
        <div className="fixed inset-0 z-[131] flex items-end justify-center bg-stone-900/40">
          <button type="button" aria-label="Dismiss" className="absolute inset-0 z-0" onClick={closeDelete} />
          <div className="relative z-10 w-full max-w-sm bg-white rounded-t-[28px] shadow-2xl px-6 pt-6 pb-8 flex flex-col gap-4">
            <h2 className="font-display text-[22px] text-stone-900">Delete your account?</h2>
            <p className="text-[13px] text-stone-600 leading-relaxed">
              This permanently deletes your profile, pantry, friends, shared items and requests. It can&apos;t be undone.
            </p>
            {deleteError && <p className="text-[12px] text-red-600">{deleteError}</p>}
            <div className="flex flex-col gap-2 mt-2">
              <button type="button" onClick={closeDelete} disabled={deleting} className={`w-full py-3 rounded-full text-[14px] font-semibold border border-stone-300 bg-white text-stone-900 disabled:opacity-50 ${pressOutline}`}>Keep my account</button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className={`w-full py-3 rounded-full text-[14px] font-semibold bg-red-600 text-white disabled:opacity-60 ${pressDark}`}
              >
                {deleting ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </div>
        </div>
      )}

      {signOutOpen && (
        <div className="fixed inset-0 z-[131] flex items-end justify-center bg-stone-900/40">
          <button type="button" aria-label="Dismiss" className="absolute inset-0 z-0" onClick={() => setSignOutOpen(false)} />
          <div className="relative z-10 w-full max-w-sm bg-white rounded-t-[28px] shadow-2xl px-6 pt-6 pb-8 flex flex-col gap-4">
            <h2 className="font-display text-[22px] text-stone-900">Sign out?</h2>
            <p className="text-[13px] text-stone-600 leading-relaxed">Your pantry stays saved to your account.</p>
            <div className="flex flex-col gap-2 mt-2">
              <button type="button" onClick={() => setSignOutOpen(false)} className={`w-full py-3 rounded-full text-[14px] font-semibold border border-stone-300 bg-white text-stone-900 ${pressOutline}`}>Stay signed in</button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className={`w-full py-3 rounded-full text-[14px] font-semibold bg-red-600 text-white ${pressDark}`}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Profile tab for guests, like the app: what guest mode means and a way to sign in. */
export function GuestProfile({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="flex flex-col gap-6 px-6 pt-3 pb-10">
      <h1 className="font-display text-[34px] leading-[1.1] tracking-[-0.01em] text-stone-900">You’re a guest.</h1>
      <p className="text-[13px] text-stone-500 leading-[20px]">
        Your pantry is saved only in this browser. Create an account to keep it safe, use it on your phone, and share
        with friends.
      </p>
      <button type="button" onClick={onSignIn} className={primaryButton}>
        Sign in / Sign up
      </button>
      <LegalLinks />
    </div>
  );
}
