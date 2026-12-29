import Link from 'next/link';

export default function PublicFooter() {
  return (
    <footer className="w-full border-t border-slate-200/80 dark:border-slate-800/80 select-none">
      <div className="max-w-2xl mx-auto px-5 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <img
            src="/logo-light.png"
            alt="Utkal Campus"
            className="h-4 w-auto object-contain shrink-0 dark:hidden"
          />
          <img
            src="/logo-dark.png"
            alt="Utkal Campus"
            className="h-4 w-auto object-contain shrink-0 hidden dark:block"
          />
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Utkal Campus
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <span>Utkal University</span>
        </div>
        <nav
          aria-label="Footer"
          className="flex items-center gap-3"
        >
          <Link
            href="/privacy"
            className="hover:text-slate-900 dark:hover:text-slate-100 transition"
          >
            Privacy Policy
          </Link>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <Link
            href="/terms"
            className="hover:text-slate-900 dark:hover:text-slate-100 transition"
          >
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
