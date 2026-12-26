import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';

function GoogleIcon() {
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

function GitHubIcon() {
    return (
        <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
        </svg>
    );
}

function MicrosoftIcon() {
    return (
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
            <rect x="1" y="1" width="9" height="9" fill="#F25022" />
            <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
            <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
            <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
        </svg>
    );
}

const PROVIDERS = [
    { id: 'google', supabaseId: 'google', name: 'Google', Icon: GoogleIcon },
    { id: 'github', supabaseId: 'github', name: 'GitHub', Icon: GitHubIcon },
    { id: 'microsoft', supabaseId: 'azure', name: 'Microsoft', Icon: MicrosoftIcon },
];

export default function OAuthButtons({ mode = 'signin', disabled = false }) {
    const toast = useToast();
    const [pendingProvider, setPendingProvider] = useState('');
    const verb = mode === 'signup' ? 'Sign up' : 'Continue';

    const handleOAuth = async (providerId, supabaseId) => {
        if (disabled || pendingProvider) return;
        if (!supabase) {
            toast.error("Couldn't sign you in. Please try again.");
            return;
        }
        setPendingProvider(providerId);
        try {
            const { data, error } = await supabase.auth.signInWithOAuth({
                provider: supabaseId,
                options: {
                    redirectTo: `${window.location.origin}/oauth2/callback`,
                },
            });
            if (error || !data?.url) {
                toast.error("Couldn't sign you in. Please try again.");
                setPendingProvider('');
                return;
            }
            window.location.assign(data.url);
        } catch {
            toast.error("Couldn't sign you in. Please try again.");
            setPendingProvider('');
        }
    };

    return (
        <div className="w-full grid grid-cols-3 gap-3">
            {PROVIDERS.map(({ id, supabaseId, name, Icon }) => {
                const label = `${verb} with ${name}`;
                return (
                    <button
                        key={id}
                        type="button"
                        disabled={disabled || Boolean(pendingProvider)}
                        aria-label={label}
                        title={label}
                        onClick={() => handleOAuth(id, supabaseId)}
                        className="h-10 w-full rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.98] text-slate-700 dark:text-slate-100 flex items-center justify-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:opacity-50"
                    >
                        <Icon />
                    </button>
                );
            })}
        </div>
    );
}
