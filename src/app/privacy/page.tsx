import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | Utkal Campus',
  description: 'How Utkal Campus collects, uses, and protects your information.',
};

const SECTIONS = [
  {
    title: 'What we collect',
    body: 'When you sign in, we store your name, email address, username, and any profile details you choose to add—such as your course, session years, bio, and profile photo. We also store the posts, announcements, comments, resources, and lost & found items you share.',
  },
  {
    title: 'How we use it',
    body: 'Your information is used only to run Utkal Campus: keeping you signed in, showing relevant campus updates for your course, delivering notifications when someone interacts with your content, and keeping the community safe.',
  },
  {
    title: 'What stays private',
    body: 'Your email address is never shown publicly on your profile, posts, or shared links. Bookmarks and saves are completely private—no one is notified when you save something. Uploaded files and images are stored privately and shared only through authorized links.',
  },
  {
    title: 'Third-party sign-in',
    body: 'If you sign in with Google, we receive only your basic account details (name, email, and profile picture) to create or access your account. We do not access your contacts, files, or other Google services.',
  },
  {
    title: 'Deleting your content',
    body: 'You can delete your posts, comments, replies, and uploaded files at any time. Deleting a post removes its comments, notifications, and attached files. You can also update your profile details and visibility preferences in Settings.',
  },
  {
    title: 'Updates to this policy',
    body: 'We may update this policy as Utkal Campus grows. If we make meaningful changes, we will update the date below.',
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <header className="sticky top-0 z-10 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition"
          >
            Back to Utkal Campus
          </Link>
          <Link
            href="/terms"
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
          >
            Terms &amp; Conditions
          </Link>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 sm:py-12 space-y-8">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Last updated December 2026
          </p>
          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 pt-1">
            Utkal Campus is built to respect your privacy. We collect only what
            we need to help students connect, share notes, and stay informed.
          </p>
        </div>

        <div className="space-y-8">
          {SECTIONS.map((section) => (
            <section key={section.title} className="space-y-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {section.title}
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Utkal Campus</span>
          <Link href="/terms" className="hover:underline">
            Terms &amp; Conditions
          </Link>
        </footer>
      </main>
    </div>
  );
}
