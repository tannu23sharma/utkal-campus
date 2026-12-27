import { useEffect } from 'react';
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

        <div className="mt-5 flex flex-col items-center">
          <OAuthButtons mode="signin" />
        </div>
      </div>
    </div>
  );
}
