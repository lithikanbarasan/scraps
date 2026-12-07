import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { CONTACT_EMAIL } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Support · Scraps",
  description: "Get help with Scraps: contact, common questions, and deleting your account.",
};

export default function SupportPage() {
  return (
    <LegalPage title="Support">
      <section>
        <h2>Contact</h2>
        <p>
          Questions, bugs or feedback: email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Please include
          what you were doing and, if you can, a screenshot.
        </p>
      </section>

      <section>
        <h2>Common questions</h2>
        <ul>
          <li>
            <strong>Why can’t I scan as a guest?</strong> Scanning uses an AI service with a limited quota, so it needs
            an account. Guests can still add items manually.
          </li>
          <li>
            <strong>Where is my guest pantry saved?</strong> Only on that device. It isn’t synced to an account and is
            removed if you delete the app.
          </li>
          <li>
            <strong>How do I add a friend?</strong> Open Friends, set your handle, then invite your friend’s handle.
            They accept the invitation on their side.
          </li>
          <li>
            <strong>I forgot my password.</strong> Use “Forgot password?” on the sign-in screen to get a reset email.
          </li>
        </ul>
      </section>

      <section>
        <h2>Delete your account</h2>
        <p>
          In the app or on the website, go to <strong>Profile → Delete account</strong>. This permanently deletes your
          profile, pantry, friends, shared items and requests. If you can’t sign in, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from your account’s email address.
        </p>
      </section>

      <section>
        <p>
          See also our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
