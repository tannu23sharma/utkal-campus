import type { Metadata } from 'next';
import Link from 'next/link';
import PublicFooter from '@/components/PublicFooter';

export const metadata: Metadata = {
  title: 'Terms & Conditions · Utkal Campus',
  description:
    'Community guidelines, eligibility, prohibited content, and enforcement terms for Utkal Campus.',
};

const SECTIONS: {
  title: string;
  body?: string;
  bullets?: string[];
}[] = [
  {
    title: '1. About Utkal Campus',
    body: 'Utkal Campus is an independent, student-built community platform created for campus life at Utkal University. It is not a registered company, commercial entity, or official university legal department, and it does not maintain a dedicated legal team.',
  },
  {
    title: '2. Eligibility',
    body: 'This platform is intended exclusively for students of Utkal University. Even if automated student-status verification is not currently enforced, non-students are not eligible to use Utkal Campus. Accounts found to be ineligible may be restricted or removed without prior notice.',
  },
  {
    title: '3. What You Can Share',
    bullets: [
      'Campus discussions, study questions, and multi-part threads.',
      'Helpful notices and announcements relevant to students and departments.',
      'Academic resources such as notes, previous year questions, and syllabi.',
      'Lost and found listings through Claim Desk.',
    ],
  },
  {
    title: '4. Prohibited Content & Behavior',
    body: 'To keep Utkal Campus safe and useful for everyone, the following are strictly prohibited:',
    bullets: [
      'Vulgar, explicit, nudity, pornography, or sexually explicit content (zero tolerance).',
      'Spam, scams, phishing, automated abuse, or repetitive promotional junk.',
      'Misinformation, fake notices, impersonation, or deliberately misleading claims.',
      'Harassment, bullying, hate speech, threats, doxxing, or sharing private personal information (PII) of others.',
      'Illegal content, copyright or academic-integrity violations, malware, or any attempt to compromise platform security.',
    ],
  },
  {
    title: '5. Moderation & Enforcement',
    body: 'Moderators and admins may take action without prior notice when these terms are violated, including:',
    bullets: [
      'Removing offending posts, comments, attachments, or resources.',
      'Applying temporary posting restrictions or pausing posting campus-wide when necessary.',
      'Suspending or permanently terminating accounts.',
      'Blocklisting email addresses or accounts associated with repeated or severe abuse.',
    ],
  },
  {
    title: '6. Reporting & Cooperation with Authorities',
    body: 'For serious violations — especially explicit or sexual content, harassment, threats, fraud, or unlawful activity — Utkal Campus may preserve relevant records and report the matter to, and cooperate with, competent legal authorities and/or university officials so appropriate action can be taken.',
  },
  {
    title: '7. User Responsibility & Disclaimer',
    body: 'You remain solely responsible for everything you post, upload, or share through your account. Utkal Campus is provided "as is" on a best-effort community basis without guarantees of uninterrupted availability, complete accuracy, or legal advice.',
  },
  {
    title: '8. Updates to These Terms',
    body: 'These terms may be updated as the platform evolves. Continued use of Utkal Campus after changes are published means you accept the updated terms.',
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors flex flex-col">
      <header className="sticky top-0 z-10 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur border-b border-slate-200/70 dark:border-slate-800/70 select-none">
        <div className="max-w-2xl mx-auto px-5 h-14 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition"
          >
            Utkal Campus
          </Link>
          <Link
            href="/"
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
          >
            Back to Utkal Campus
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-5 py-10 space-y-8">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Terms &amp; Conditions
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Last updated: December 29, 2026
          </p>
          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 pt-1">
            By accessing or using Utkal Campus, you agree to follow these
            community rules and terms.
          </p>
        </div>

        <div className="space-y-7">
          {SECTIONS.map((section) => (
            <section key={section.title} className="space-y-2.5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {section.title}
              </h2>
              {section.body && (
                <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {section.body}
                </p>
              )}
              {section.bullets && (
                <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {section.bullets.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
