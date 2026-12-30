import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from '@/lib/navigation';
import {
  AltArrowLeftLinearIcon,
  Logout2LinearIcon,
  VolumeCrossLinearIcon,
  VolumeLoudLinearIcon,
} from '@solar-icons/react';
import { isSoundEnabled, setSoundEnabled } from '@/lib/sounds';
import { useSmartBack } from '../utils/useSmartBack';
import type { Provider } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { isAuthProviderEnabled } from '@/lib/authConfig';
import api from '@/lib/apiClient';
import ThemeToggle from '../components/ThemeToggle';
import { clearAuthSession } from '../utils/authSession';
import { clearFeedCache } from '../utils/feedCache';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../utils/errorCatalog';

const LOCKOUT_MESSAGE = 'At least one sign-in method required';

function GoogleLogo() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

function GitHubLogo() {
  return (
    <svg
      className="w-4 h-4 shrink-0 fill-current"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

function MicrosoftLogo() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

const OAUTH_PROVIDERS = [
  { id: 'google', name: 'Google', Logo: GoogleLogo },
  { id: 'github', name: 'GitHub', Logo: GitHubLogo },
  { id: 'microsoft', name: 'Microsoft', Logo: MicrosoftLogo },
];

interface SecurityIdentity {
  provider?: string;
  email?: string;
  connectedAt?: string;
}

export default function Settings() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
  const profileTarget = storedUser?.username
    ? `/@${encodeURIComponent(storedUser.username)}`
    : '/profile';
  const goBack = useSmartBack(profileTarget, { preferFallback: true });
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [security, setSecurity] = useState<{
    email: string;
    identities: SecurityIdentity[];
    loading: boolean;
  }>({
    email: '',
    identities: [],
    loading: true,
  });
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const toast = useToast();

  const handledLinkParamsRef = useRef(false);

  useEffect(() => {
    if (handledLinkParamsRef.current) return;
    handledLinkParamsRef.current = true;
    const linked = searchParams.get('linked');
    const linkError = searchParams.get('linkError');
    if (linked) {
      const label =
        OAUTH_PROVIDERS.find((p) => p.id === linked)?.name || linked;
      toast.success(`${label} account connected.`);
    } else if (linkError === 'identity_already_linked') {
      toast.error('That account is already linked elsewhere.');
    } else if (linkError) {
      toast.error("Couldn't connect that account. Try again.");
    }
  }, [searchParams, toast]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Settings';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/auth/security')
      .then(({ data }) => {
        if (cancelled) return;
        setSecurity({
          email: data.email || '',
          identities: Array.isArray(data.identities) ? data.identities : [],
          loading: false,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setSecurity((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!searchParams.get('linked') && !searchParams.get('linkError'))
      return;
    setSearchParams({});
  }, [searchParams, setSearchParams]);

  const [signingOut, setSigningOut] = useState(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      clearFeedCache();
      await clearAuthSession();
      navigate('/', { replace: true });
    } catch {
      toast.error("Couldn't sign out. Please try again.");
      setSigningOut(false);
    }
  };

  const handleLinkProvider = async (providerId: string) => {
    if (!isAuthProviderEnabled(providerId)) return;
    if (busyProvider) return;
    if (!supabase) {
      toast.error("Couldn't connect that account.");
      return;
    }
    setBusyProvider(providerId);
    try {
      await api.post(`/auth/security/link-intent/${providerId}`);
      const supabaseProvider: Provider =
        providerId === 'microsoft' ? 'azure' : (providerId as Provider);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: supabaseProvider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setBusyProvider(null);
        toast.error("Couldn't connect that account.");
      }
    } catch (err: unknown) {
      setBusyProvider(null);
      toast.error(getApiErrorMessage(err, "Couldn't connect that account."));
    }
  };

  const handleUnlinkProvider = async (providerId: string) => {
    if (busyProvider) return;
    if (security.identities.length <= 1) {
      toast.error(LOCKOUT_MESSAGE);
      return;
    }
    setBusyProvider(providerId);
    try {
      const { data } = await api.delete(
        `/auth/security/identities/${providerId}`
      );
      setSecurity({
        email: data.email || security.email,
        identities: Array.isArray(data.identities) ? data.identities : [],
        loading: false,
      });
      toast.success(data.message || 'Account disconnected.');
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Couldn't disconnect that account."));
    } finally {
      setBusyProvider(null);
    }
  };

  const activeMethodCount = security.identities.length;

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors overflow-x-hidden">
      <header className="sticky top-0 z-10 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
          >
            <AltArrowLeftLinearIcon className="w-5 h-5" />
          </button>
          <h1 className="text-base font-semibold">Account Settings</h1>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-2 divide-y divide-slate-200/70 dark:divide-slate-800/70">
        <section className="py-4 space-y-1">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 pb-2">
            Preferences
          </h2>
          <div className="min-h-[44px] flex items-center justify-between gap-4 py-2">
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Appearance
            </div>
            <div className="shrink-0">
              <ThemeToggle />
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={soundOn}
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              setSoundEnabled(next);
            }}
            className="w-full min-h-[44px] flex items-center justify-between gap-4 py-2 text-left select-none"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
              {soundOn ? (
                <VolumeLoudLinearIcon className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              ) : (
                <VolumeCrossLinearIcon className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              )}
              <span>Sound effects</span>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                soundOn
                  ? 'bg-indigo-600 dark:bg-indigo-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  soundOn ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>
        </section>

        <section className="py-4 space-y-2">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Sign in methods
            </h3>
            <div className="space-y-1.5">
              {OAUTH_PROVIDERS.map(({ id, name, Logo }) => {
                const identity = security.identities.find(
                  (i) => i.provider?.toLowerCase() === id
                );
                const isConnected = Boolean(identity);
                const isOnlyMethod = isConnected && activeMethodCount <= 1;
                const isProviderDisabled =
                  !isAuthProviderEnabled(id) && !isConnected;

                return (
                  <div
                    key={id}
                    className="min-h-[44px] flex items-center justify-between gap-4 py-1"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Logo />
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {name}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={
                        isProviderDisabled ||
                        (isConnected && isOnlyMethod) ||
                        busyProvider === id
                      }
                      aria-disabled={isProviderDisabled || undefined}
                      title={
                        isProviderDisabled
                          ? 'Temporarily unavailable'
                          : isConnected && isOnlyMethod
                            ? LOCKOUT_MESSAGE
                            : undefined
                      }
                      onClick={() => {
                        if (isProviderDisabled) return;
                        if (isConnected) {
                          handleUnlinkProvider(id);
                        } else {
                          handleLinkProvider(id);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed transition shrink-0 ${
                        isConnected
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 dark:text-rose-400'
                          : 'bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {busyProvider === id
                        ? isConnected
                          ? 'Disconnecting...'
                          : 'Connecting...'
                        : isConnected
                          ? 'Disconnect'
                          : 'Connect'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="py-4 space-y-3">
          <button
            type="button"
            disabled={signingOut}
            onClick={handleLogout}
            className="w-full min-h-[44px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/35 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100/80 dark:hover:bg-rose-950/55 disabled:opacity-60 flex items-center justify-center gap-2 select-none"
          >
            <Logout2LinearIcon className="w-4 h-4 shrink-0" />
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:underline"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="hover:underline"
            >
              Terms &amp; Conditions
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
