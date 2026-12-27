import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions | Utkal Campus',
  description: 'Simple guidelines for using Utkal Campus.',
};

const SECTIONS = [
  {
    title: 'Using Utkal Campus',
    body: 'By creating an account or using Utkal Campus, you agree to follow these terms. You are responsible for keeping your sign-in details safe and for everything shared from your account.',
  },
  {
    title: 'Community standards',
    body: 'Be respectful to fellow students and staff. Do not post harassment, hate speech, spam, scams, impersonation, or misleading campus announcements. Keep lost & found listings honest and accurate.',
  },
  {
    title: 'Your content',
    body: 'You keep ownership of the posts, notes, PDFs, and photos you share. By uploading content, you allow Utkal Campus to store and display it inside the platform according to the audience you choose.',
  },
  {
    title: 'Shared resources',
    body: 'Only upload study materials, notes, question papers, and images that you have the right to share. Do not upload malware, private personal records, or content that violates someone else’s rights.',
  },
  {
    title: 'Removing content and accounts',
    body: 'You can delete your own posts, comments, and resources at any time. We may remove content or limit access for accounts that break these terms or put other students at risk.',
  },
  {
    title: 'Availability',
    body: 'We work to keep Utkal Campus reliable, but the service is provided as is and may occasionally be updated or temporarily unavailable for maintenance.',
  },
  {
    title: 'Changes to these terms',
    body: 'We may revise these terms from time to time. Continuing to use Utkal Campus after updates means you accept the updated terms.',
  },
];

export default function TermsPage() {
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
            href="/privacy"
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
          >
            Privacy Policy
          </Link>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 sm:py-12 space-y-8">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Terms &amp; Conditions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Last updated December 2026
          </p>
          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 pt-1">
            Simple, clear guidelines to keep Utkal Campus helpful and welcoming
            for everyone.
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
          <Link href="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
        </footer>
      </main>
    </div>
  );
}
