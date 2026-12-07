import Link from "next/link";
import type { ReactNode } from "react";

export const CONTACT_EMAIL = "lithika.anba@gmail.com";

/** Simple readable layout for the privacy and support pages (linked from the App Store listing). */
export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-stone-200 px-4 py-10 text-stone-900 font-sans">
      <article className="mx-auto w-full max-w-2xl rounded-[28px] bg-white p-7 sm:p-10 shadow-xl">
        <Link href="/" className="text-sm text-stone-500 underline">
          ← Scraps
        </Link>
        <h1 className="mt-4 font-serif text-[34px] leading-tight">{title}</h1>
        {updated && <p className="mt-2 text-sm text-stone-500">Last updated {updated}</p>}
        <div className="mt-8 flex flex-col gap-7 text-[15px] leading-relaxed text-stone-700 [&_h2]:font-serif [&_h2]:text-[21px] [&_h2]:text-stone-900 [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5 [&_a]:underline [&_a]:text-stone-900 [&_strong]:text-stone-900">
          {children}
        </div>
      </article>
    </main>
  );
}
