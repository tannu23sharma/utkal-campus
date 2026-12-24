import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';

const ERROR_MESSAGES = {
    email_unverified:
        'Your OAuth provider did not provide a verified email address. Please verify your email with the provider or register with email and password.',
    unverified_local_account:
        'An unconfirmed account already exists for this email. Please confirm your email first before linking an OAuth provider.',
    oauth_failed: 'OAuth sign-in could not be completed. Please try again.',
};

export default function OAuthCallback() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const errorCode = searchParams.get('error');
    const hash = typeof window !== 'undefined' && window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : '';
    const token = errorCode ? '' : new URLSearchParams(hash).get('token') || '';
    const [error, setError] = useState(() => {
        if (errorCode) return ERROR_MESSAGES[errorCode] || ERROR_MESSAGES.oauth_failed;
        if (!token) return 'Missing authentication token from OAuth callback.';
        return '';
    });

    useEffect(() => {
        if (errorCode || !token) return;

        let cancelled = false;
        localStorage.setItem('token', token);
        api.get('/profile')
            .then(({ data }) => {
                if (cancelled) return;
                const needsDepartment = !data?.department;
                localStorage.setItem(
                    'user',
                    JSON.stringify({
                        id: data.id,
                        username: data.username,
                        email: data.email || '',
                        fullName: data.fullName,
                        department: data.department,
                        role: data.role,
                        profilePictureUrl: data.profilePictureUrl,
                        bannerImageUrl: data.bannerImageUrl,
                        profileCompleted: !needsDepartment,
                    })
                );
                navigate(needsDepartment ? '/complete-profile' : '/#posts', { replace: true });
            })
            .catch(() => {
                if (cancelled) return;
                localStorage.removeItem('token');
                setError('Could not load your profile after OAuth sign-in.');
            });

        return () => {
            cancelled = true;
        };
    }, [errorCode, token, navigate]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 transition-colors">
            <div className="max-w-md w-full bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {error ? 'Sign-in issue' : 'Signing you in...'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {error || 'Completing OAuth authentication.'}
                    </p>
                </div>

                {error && (
                    <Link
                        to="/login"
                        className="block w-full py-2.5 text-center bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition"
                    >
                        Back to Login
                    </Link>
                )}
            </div>
        </div>
    );
}
