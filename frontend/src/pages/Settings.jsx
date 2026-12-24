import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AltArrowDownLinearIcon, AltArrowLeftLinearIcon, LockLinearIcon } from '@solar-icons/react';
import { useSmartBack } from '../utils/useSmartBack';
import api from '../api/axios';
import ThemeToggle from '../components/ThemeToggle';
import { clearAuthSession } from '../utils/authSession';

const LOCKOUT_MESSAGE = 'At least one sign-in method required';

function GoogleLogo() {
    return (
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
        </svg>
    );
}

function GitHubLogo() {
    return (
        <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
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

const VISIBILITY_OPTIONS = [
    { value: 'ALL', label: 'Everyone' },
    { value: 'DEPARTMENT', label: 'My Department' },
    { value: 'PRIVATE', label: 'Only Me' },
];

const POST_VISIBILITY_OPTIONS = [
    { value: 'GLOBAL', label: 'University' },
    { value: 'DEPARTMENT', label: 'My Department' },
];

function Switch({ checked, onChange, label }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 ${
                checked
                    ? 'bg-indigo-600 dark:bg-indigo-500'
                    : 'bg-slate-300 dark:bg-slate-700'
            }`}
        >
            <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    checked ? 'translate-x-6' : 'translate-x-1'
                }`}
            />
        </button>
    );
}

export default function Settings() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const profileTarget = storedUser?.username
        ? `/@${encodeURIComponent(storedUser.username)}`
        : '/profile';
    const goBack = useSmartBack(profileTarget, { preferFallback: true });
    const dropdownRef = useRef(null);
    const postVisDropdownRef = useRef(null);
    const [visibilityOpen, setVisibilityOpen] = useState(false);
    const [postVisibilityOpen, setPostVisibilityOpen] = useState(false);

    const [security, setSecurity] = useState({
        email: '',
        hasPassword: true,
        identities: [],
        loading: true,
    });
    const [busyProvider, setBusyProvider] = useState(null);
    const [toast, setToast] = useState(() => {
        const linked = searchParams.get('linked');
        const linkError = searchParams.get('linkError');
        const passwordUpdated = searchParams.get('passwordUpdated');
        if (passwordUpdated) {
            return { type: 'success', message: 'Password updated successfully.' };
        }
        if (linked) {
            const label = OAUTH_PROVIDERS.find((p) => p.id === linked)?.name || linked;
            return { type: 'success', message: `${label} account connected.` };
        }
        if (linkError === 'identity_already_linked') {
            return { type: 'error', message: 'That OAuth account is already linked to another user.' };
        }
        if (linkError) {
            return { type: 'error', message: 'Could not link OAuth account. Please try again.' };
        }
        return null;
    }); // { type: 'success' | 'error', message }

    const showToast = (type, message) => {
        setToast({ type, message });
    };

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(t);
    }, [toast]);

    useEffect(() => {
        const prevTitle = document.title;
        document.title = 'Account Settings — Utkal Campus';
        return () => {
            document.title = prevTitle;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        api.get('/auth/security')
            .then(({ data }) => {
                if (cancelled) return;
                setSecurity({
                    email: data.email || '',
                    hasPassword: Boolean(data.hasPassword),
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
        if (!searchParams.get('linked') && !searchParams.get('linkError') && !searchParams.get('passwordUpdated')) return;
        setSearchParams({}, { replace: true });
    }, [searchParams, setSearchParams]);

    const [prefs, setPrefs] = useState(() =>
        JSON.parse(localStorage.getItem('userPrefs') || '{"emailNotifs":true}')
    );
    const [privacy, setPrivacy] = useState(() =>
        JSON.parse(
            localStorage.getItem('userPrivacy') ||
                '{"scope":"ALL","showPhoto":true}'
        )
    );

    useEffect(() => {
        if (!visibilityOpen && !postVisibilityOpen) return;
        const onPointerDown = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setVisibilityOpen(false);
            }
            if (postVisDropdownRef.current && !postVisDropdownRef.current.contains(e.target)) {
                setPostVisibilityOpen(false);
            }
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setVisibilityOpen(false);
                setPostVisibilityOpen(false);
            }
        };
        document.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [visibilityOpen, postVisibilityOpen]);

    const updatePrefs = (next) => {
        const updated = { ...prefs, ...next };
        setPrefs(updated);
        localStorage.setItem('userPrefs', JSON.stringify(updated));
    };

    const updatePrivacy = (next) => {
        const updated = { ...privacy, ...next };
        setPrivacy(updated);
        localStorage.setItem('userPrivacy', JSON.stringify(updated));
    };

    const handleLogout = () => {
        clearAuthSession();
        navigate('/login', { replace: true });
    };

    const handleLinkProvider = async (providerId) => {
        if (busyProvider) return;
        setBusyProvider(providerId);
        try {
            await api.post(`/auth/security/link-intent/${providerId}`);
            window.location.assign(`/oauth2/authorization/${providerId}`);
        } catch (err) {
            setBusyProvider(null);
            showToast('error', err.response?.data?.error || 'Could not start account linking.');
        }
    };

    const handleUnlinkProvider = async (providerId) => {
        if (busyProvider) return;
        const activeMethods = (security.hasPassword ? 1 : 0) + security.identities.length;
        if (activeMethods <= 1) {
            showToast('error', LOCKOUT_MESSAGE);
            return;
        }
        setBusyProvider(providerId);
        try {
            const { data } = await api.delete(`/auth/security/identities/${providerId}`);
            setSecurity({
                email: data.email || security.email,
                hasPassword: Boolean(data.hasPassword),
                identities: Array.isArray(data.identities) ? data.identities : [],
                loading: false,
            });
            showToast('success', data.message || 'Account disconnected.');
        } catch (err) {
            showToast('error', err.response?.data?.error || 'Could not unlink provider.');
        } finally {
            setBusyProvider(null);
        }
    };

    const handleUnlinkPassword = async () => {
        if (busyProvider) return;
        const activeMethods = (security.hasPassword ? 1 : 0) + security.identities.length;
        if (activeMethods <= 1) {
            showToast('error', LOCKOUT_MESSAGE);
            return;
        }
        setBusyProvider('password');
        try {
            const { data } = await api.delete('/auth/security/password');
            setSecurity({
                email: data.email || security.email,
                hasPassword: Boolean(data.hasPassword),
                identities: Array.isArray(data.identities) ? data.identities : [],
                loading: false,
            });
            showToast('success', data.message || 'Password sign-in disabled.');
        } catch (err) {
            showToast('error', err.response?.data?.error || 'Could not disable Password.');
        } finally {
            setBusyProvider(null);
        }
    };

    const activeMethodCount = (security.hasPassword ? 1 : 0) + security.identities.length;

    const currentVisibilityLabel =
        VISIBILITY_OPTIONS.find((o) => o.value === privacy.scope)?.label ||
        'Everyone';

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

            {toast && (
                <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)]">
                    <div
                        role="status"
                        className={`px-4 py-3 rounded-xl shadow-lg text-xs font-medium flex items-center justify-between gap-3 ${
                            toast.type === 'error'
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        }`}
                    >
                        <span>{toast.message}</span>
                        <button
                            type="button"
                            onClick={() => setToast(null)}
                            aria-label="Dismiss notification"
                            className="opacity-75 hover:opacity-100 text-xs shrink-0"
                        >
                            ✕
                        </button>
                    </div>
                </div>
            )}

            <main className="max-w-2xl mx-auto px-4 py-2 divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {/* Preferences */}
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
                    <div className="min-h-[44px] flex items-center justify-between gap-4 py-2">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            Email notifications
                        </div>
                        <Switch
                            checked={Boolean(prefs.emailNotifs)}
                            onChange={(val) => updatePrefs({ emailNotifs: val })}
                            label="Email notifications"
                        />
                    </div>
                </section>

                {/* Privacy */}
                <section className="py-4 space-y-1">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 pb-2">
                        Privacy
                    </h2>
                    <div className="min-h-[44px] flex items-center justify-between gap-4 py-2">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            Profile visibility
                        </div>
                        <div ref={dropdownRef} className="relative shrink-0">
                            <button
                                type="button"
                                onClick={() => setVisibilityOpen((o) => !o)}
                                aria-haspopup="listbox"
                                aria-expanded={visibilityOpen}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200/60 dark:text-slate-200 dark:hover:bg-slate-800/80 transition"
                            >
                                <span>{currentVisibilityLabel}</span>
                                <AltArrowDownLinearIcon className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                            {visibilityOpen && (
                                <div
                                    role="listbox"
                                    className="absolute right-0 mt-1 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-30 py-1 text-xs"
                                >
                                    {VISIBILITY_OPTIONS.map((opt) => {
                                        const active = privacy.scope === opt.value;
                                        return (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                role="option"
                                                aria-selected={active}
                                                onClick={() => {
                                                    updatePrivacy({ scope: opt.value });
                                                    setVisibilityOpen(false);
                                                }}
                                                className={`w-full flex items-center justify-between px-3 py-2 text-left transition ${
                                                    active
                                                        ? 'text-indigo-600 dark:text-indigo-400 font-semibold bg-indigo-50/60 dark:bg-indigo-950/40'
                                                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <span>{opt.label}</span>
                                                {active && <span aria-hidden="true">✓</span>}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="min-h-[44px] flex items-center justify-between gap-4 py-2">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            Default post visibility
                        </div>
                        <div ref={postVisDropdownRef} className="relative shrink-0">
                            <button
                                type="button"
                                onClick={() => setPostVisibilityOpen((o) => !o)}
                                aria-haspopup="listbox"
                                aria-expanded={postVisibilityOpen}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200/60 dark:text-slate-200 dark:hover:bg-slate-800/80 transition"
                            >
                                <span>
                                    {POST_VISIBILITY_OPTIONS.find(
                                        (o) => o.value === (privacy.defaultPostVisibility || 'ALL')
                                    )?.label || 'University'}
                                </span>
                                <AltArrowDownLinearIcon className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                            {postVisibilityOpen && (
                                <div
                                    role="listbox"
                                    className="absolute right-0 mt-1 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-30 py-1 text-xs"
                                >
                                    {POST_VISIBILITY_OPTIONS.map((opt) => {
                                        const active = (privacy.defaultPostVisibility || 'ALL') === opt.value;
                                        return (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                role="option"
                                                aria-selected={active}
                                                onClick={() => {
                                                    updatePrivacy({ defaultPostVisibility: opt.value });
                                                    setPostVisibilityOpen(false);
                                                }}
                                                className={`w-full flex items-center justify-between px-3 py-2 text-left transition ${
                                                    active
                                                        ? 'text-indigo-600 dark:text-indigo-400 font-semibold bg-indigo-50/60 dark:bg-indigo-950/40'
                                                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                <span>{opt.label}</span>
                                                {active && <span aria-hidden="true">✓</span>}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="min-h-[44px] flex items-center justify-between gap-4 py-2">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            Show profile photo
                        </div>
                        <Switch
                            checked={Boolean(privacy.showPhoto)}
                            onChange={(val) => updatePrivacy({ showPhoto: val })}
                            label="Show profile photo"
                        />
                    </div>
                </section>

                {/* Security */}
                <section className="py-4 space-y-4">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Security
                    </h2>

                    {/* Password (Top Action — only when enabled) */}
                    {security.hasPassword && (
                        <div className="min-h-[44px] flex items-center justify-between gap-4 py-1">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                Password
                            </div>
                            <button
                                type="button"
                                onClick={() => navigate('/account/security/change-password')}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition shrink-0"
                            >
                                Change Password
                            </button>
                        </div>
                    )}

                    {/* Sign in methods */}
                    <div className="space-y-2 pt-1">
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

                                return (
                                    <div key={id} className="min-h-[44px] flex items-center justify-between gap-4 py-1">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Logo />
                                            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                                {name}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={(isConnected && isOnlyMethod) || busyProvider === id}
                                            title={isConnected && isOnlyMethod ? LOCKOUT_MESSAGE : undefined}
                                            onClick={() =>
                                                isConnected
                                                    ? handleUnlinkProvider(id)
                                                    : handleLinkProvider(id)
                                            }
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

                            {/* Password */}
                            <div className="min-h-[44px] flex items-center justify-between gap-4 py-1">
                                <div className="flex items-center gap-3 min-w-0">
                                    <LockLinearIcon className="w-4 h-4 shrink-0 text-slate-600 dark:text-slate-300" />
                                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                        Password
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    disabled={
                                        (security.hasPassword && activeMethodCount <= 1) ||
                                        busyProvider === 'password'
                                    }
                                    title={
                                        security.hasPassword && activeMethodCount <= 1
                                            ? LOCKOUT_MESSAGE
                                            : undefined
                                    }
                                    onClick={() =>
                                        security.hasPassword
                                            ? handleUnlinkPassword()
                                            : navigate('/account/security/change-password')
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed transition shrink-0 ${
                                        security.hasPassword
                                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 dark:text-rose-400'
                                            : 'bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                                    }`}
                                >
                                    {busyProvider === 'password'
                                        ? 'Disabling...'
                                        : security.hasPassword
                                          ? 'Disable'
                                          : 'Enable'}
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Account */}
                <section className="py-4">
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="min-h-[44px] text-sm font-medium text-rose-600 dark:text-rose-400 hover:underline"
                    >
                        Sign out
                    </button>
                </section>
            </main>
        </div>
    );
}
