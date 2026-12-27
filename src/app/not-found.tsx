import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: '404 — Page not found | Utkal Campus',
};

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-4 py-12">
        <p className="text-6xl font-extrabold tracking-tight text-slate-300 dark:text-slate-700">
          404
        </p>
        <h1 className="text-2xl font-bold tracking-tight">Page not found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          This page isn&apos;t available anymore.
        </p>
        <Link
          href="/posts"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-full text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
        >
          Back to campus feed
        </Link>
      </div>
    </div>
  );
}
