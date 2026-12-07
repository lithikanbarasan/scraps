import type { Metadata } from "next";
import LegalPage, { CONTACT_EMAIL } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy · Scraps",
  description: "What Scraps collects, why, who it is shared with, and how to delete it.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 6, 2026">
      <section>
        <p>
          Scraps helps you track the food you have, find recipes that use it, and share extras with friends. This
          policy covers the Scraps iPhone app and the website at scraps-one.vercel.app. Questions:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </section>

      <section>
        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Account:</strong> your email address, password (stored hashed by our authentication provider), first
            and last name, and the handle you choose.
          </li>
          <li>
            <strong>Pantry:</strong> the items you add — name, quantity, unit, expiry date and estimated cost.
          </li>
          <li>
            <strong>Friends and sharing:</strong> who you invite or accept as friends, the items you share, and requests
            you send or receive. Shared items and your name and handle are visible to your accepted friends.
          </li>
          <li>
            <strong>Photos you scan:</strong> when you scan groceries, the photo is sent to our server and on to an AI
            service to identify the items (see below). We do not store your photos.
          </li>
        </ul>
        <p className="mt-3">
          We don’t use advertising, analytics or tracking tools, and we don’t sell your data or use it to track you
          across other apps or websites.
        </p>
      </section>

      <section>
        <h2>Guest mode and data on your device</h2>
        <p>
          If you continue as a guest, your pantry is saved only on your device and is never sent to our servers (except
          ingredient names used to find recipes, below). On your device, Scraps also stores your sign-in session and your
          saved and cooked recipe lists. Deleting the app removes this data.
        </p>
      </section>

      <section>
        <h2>Services that process your data</h2>
        <ul>
          <li>
            <strong>Supabase</strong> stores your account, pantry and sharing data, and handles sign-in.
          </li>
          <li>
            <strong>Vercel</strong> hosts the website and the server that handles scans and recipe searches. Like most
            hosts, it may keep short-lived technical logs such as IP addresses.
          </li>
          <li>
            <strong>Google Gemini API</strong> receives scan photos to identify groceries, counts and prices. Google
            handles them under its Gemini API terms; depending on the service tier, Google may retain and review this
            content to improve its products. Please don’t scan photos that show people or personal information.
          </li>
          <li>
            <strong>TheMealDB</strong> receives ingredient names from your pantry (not your name or account) to find
            matching recipes.
          </li>
          <li>
            <strong>Google Fonts</strong> serves the website’s fonts, so your browser connects to Google when you visit.
          </li>
        </ul>
      </section>

      <section>
        <h2>Why we use it</h2>
        <p>
          Only to run Scraps: to keep your pantry, show what’s expiring, suggest recipes, scan groceries, and let you
          share food with friends you’ve accepted.
        </p>
      </section>

      <section>
        <h2>Deleting your data</h2>
        <p>
          You can delete your account at any time in the app or on the website under <strong>Profile → Delete
          account</strong>. This permanently deletes your profile, pantry, friends, shared items and requests. You can
          also email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> to ask for a copy or deletion of your data.
        </p>
      </section>

      <section>
        <h2>Who Scraps is for</h2>
        <p>Scraps is intended for people aged 18 and over. We don’t knowingly collect data from children.</p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If this policy changes, we’ll update this page and the date above. Significant changes will also be
          mentioned in the app.
        </p>
      </section>
    </LegalPage>
  );
}
