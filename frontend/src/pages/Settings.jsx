import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AltArrowDownLinearIcon, AltArrowLeftLinearIcon } from '@solar-icons/react';
import { useSmartBack } from '../utils/useSmartBack';
import ThemeToggle from '../components/ThemeToggle';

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
    const goBack = useSmartBack('/profile');
    const dropdownRef = useRef(null);
    const postVisDropdownRef = useRef(null);
    const [visibilityOpen, setVisibilityOpen] = useState(false);
    const [postVisibilityOpen, setPostVisibilityOpen] = useState(false);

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
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login', { replace: true });
    };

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
                    <h1 className="text-base font-semibold">Settings &amp; Privacy</h1>
                </div>
            </header>

            <main className="max-w-2xl mx-auto px-4 py-2 divide-y divide-slate-200/70 dark:divide-slate-800/70">
                {/* Preferences */}
                <section className="py-4 space-y-1">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 pb-2">
                        Preferences
                    </h2>
                    <div className="min-h-[44px] flex items-center justify-between gap-4 py-2">
                        <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                Appearance
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Switch between light and dark theme
                            </p>
                        </div>
                        <div className="shrink-0">
                            <ThemeToggle />
                        </div>
                    </div>
                    <div className="min-h-[44px] flex items-center justify-between gap-4 py-2">
                        <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                Email notifications
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Receive campus updates and reply alerts
                            </p>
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
                        <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                Profile visibility
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Control who can view your campus profile
                            </p>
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
                        <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                Default post visibility
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Default audience when creating a new post
                            </p>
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
                        <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                Show profile photo
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Display your avatar on posts and comments
                            </p>
                        </div>
                        <Switch
                            checked={Boolean(privacy.showPhoto)}
                            onChange={(val) => updatePrivacy({ showPhoto: val })}
                            label="Show profile photo"
                        />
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
