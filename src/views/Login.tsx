import { useEffect } from 'react';
import { Link } from '@/lib/navigation';
import OAuthButtons from '../components/OAuthButtons';

export default function Login() {
  useEffect(() => {
    const prev = document.title;
    document.title = 'Log in';
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className="h-dvh overflow-hidden flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950 px-5 py-2 transition-colors select-none">
      <div className="max-w-sm w-full min-h-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            Welcome to Utkal Campus
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Sign in or create
          </p>
        </div>

        <div className="mt-5 flex flex-col items-center gap-3">
          <OAuthButtons mode="signin" />
          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
            By continuing, you agree to our{' '}
            <Link
              to="/terms"
              className="text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Terms
            </Link>{' '}
            and{' '}
            <Link
              to="/privacy"
              className="text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
