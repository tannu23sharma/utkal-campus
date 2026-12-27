'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-4 py-12">
        <h1 className="text-xl font-bold tracking-tight">
          This page didn&apos;t load.
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Try reloading in a moment.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-full text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
        >
          Reload
        </button>
      </div>
    </div>
  );
}
