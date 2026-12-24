import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';

export default function ConfirmEmail() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const token = searchParams.get('token') || '';
    const [status, setStatus] = useState(token ? 'verifying' : 'error');
    const [error, setError] = useState(token ? '' : 'Missing confirmation token.');

    useEffect(() => {
        if (!token) return;
        let cancelled = false;
        api.post('/auth/confirm-email', { token })
            .then(({ data }) => {
                if (cancelled) return;
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data));
                setStatus('confirmed');
                navigate(data.profileCompleted === false ? '/complete-profile' : '/', { replace: true });
            })
            .catch((err) => {
                if (cancelled) return;
                setStatus('error');
                setError(err.response?.data?.error || 'Could not confirm your email.');
            });
        return () => {
            cancelled = true;
        };
    }, [token, navigate]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 transition-colors">
            <div className="max-w-md w-full bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 space-y-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                        {status === 'verifying'
                            ? 'Confirming email...'
                            : status === 'confirmed'
                              ? 'Email confirmed'
                              : 'Confirmation failed'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {status === 'verifying'
                            ? 'Verifying your confirmation link.'
                            : status === 'confirmed'
                              ? 'Redirecting you to complete your profile...'
                              : error}
                    </p>
                </div>

                {status === 'error' && (
                    <div className="flex flex-col gap-2 pt-2">
                        <Link
                            to="/login"
                            className="w-full py-2.5 text-center bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition"
                        >
                            Go to Login
                        </Link>
                        <Link
                            to="/register"
                            className="w-full py-2.5 text-center border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium rounded-lg text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            Back to Register
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}
