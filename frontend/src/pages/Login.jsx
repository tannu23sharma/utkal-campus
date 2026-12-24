import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { FloatingInput } from '../components/FloatingField';
import OAuthButtons from '../components/OAuthButtons';
import { useAuthKeyboardFocus } from '../utils/useAuthKeyboardFocus';

const DEV_ACCOUNTS = [
    {
        id: 'dev-bironchi',
        name: 'Biranchi Kulesika',
        email: 'bironchi.kulesika@utkal.ac.in',
        password: 'password123',
        department: 'Computer Science & Applications',
        course: 'MCA',
        startingYear: 2024,
        passingOutYear: 2026,
    },
    {
        id: 'dev-tanu',
        name: 'Tanu Sharma',
        email: 'tanu.sharma@utkal.ac.in',
        password: 'password123',
        department: 'Computer Science & Applications',
        course: 'MCA',
        startingYear: 2024,
        passingOutYear: 2026,
    },
];

export default function Login() {
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [unverifiedEmail, setUnverifiedEmail] = useState('');
    const [resendMessage, setResendMessage] = useState('');
    const [resending, setResending] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const { hideBelowButton, inputFocusProps, submitButtonProps } = useAuthKeyboardFocus();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setUnverifiedEmail('');
        setResendMessage('');
        try {
            const { data } = await api.post('/auth/login', { email, password });
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data));
            navigate('/', { replace: true });
        } catch (err) {
            if (err.response?.status === 403 && err.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
                setUnverifiedEmail(err.response.data.email || email.trim().toLowerCase());
            }
            setError(err.response?.data?.error || 'Invalid email or password');
        }
    };

    const handleResendConfirmation = async () => {
        if (!unverifiedEmail || resending) return;
        setResending(true);
        setResendMessage('');
        try {
            const { data } = await api.post('/auth/resend-confirmation', { email: unverifiedEmail });
            setResendMessage(data?.message || 'Confirmation email sent.');
        } catch (err) {
            setResendMessage(err.response?.data?.error || 'Could not resend confirmation email.');
        } finally {
            setResending(false);
        }
    };

    const handleDevLogin = async (account) => {
        setError('');
        try {
            const { data } = await api.post('/auth/login', {
                email: account.email,
                password: account.password,
            });
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data));
            navigate('/', { replace: true });
        } catch (err) {
            // If account doesn't exist in Supabase yet (401), auto-register it once
            if (err.response?.status === 401) {
                try {
                    const { data } = await api.post('/auth/register', {
                        fullName: account.name,
                        email: account.email,
                        password: account.password,
                        department: account.department,
                        course: account.course,
                        startingYear: account.startingYear,
                        passingOutYear: account.passingOutYear,
                    });
                    localStorage.setItem('token', data.token);
                    localStorage.setItem('user', JSON.stringify(data));
                    navigate('/', { replace: true });
                    return;
                } catch (regErr) {
                    setError(regErr.response?.data?.error || 'Could not auto-create dev account');
                    return;
                }
            }
            setError(err.response?.data?.error || 'Dev account login failed');
        }
    };

    const inputClass =
        '!bg-white dark:!bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:focus:ring-indigo-400/40';

    return (
        <div className="h-dvh overflow-hidden flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950 px-5 py-2 transition-colors">
            <div className="max-w-sm w-full min-h-0">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                        Welcome back
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Sign in to Utkal Campus
                    </p>
                </div>

                {error && (
                    <div className="mt-3 p-2.5 text-xs sm:text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg space-y-1.5">
                        <p>{error}</p>
                        {unverifiedEmail && (
                            <div className="pt-1">
                                <button
                                    type="button"
                                    onClick={handleResendConfirmation}
                                    disabled={resending}
                                    className="text-xs font-semibold underline hover:opacity-80 disabled:opacity-50"
                                >
                                    {resending ? 'Sending confirmation...' : 'Resend confirmation email'}
                                </button>
                                {resendMessage && (
                                    <p className="mt-1 text-xs text-indigo-700 dark:text-indigo-300">
                                        {resendMessage}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                )}
                {/* Email & Password Form */}
                <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                    <FloatingInput
                        id="login-email"
                        label="Email"
                        type="email"
                        autoComplete="email"
                        required
                        className={inputClass}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        {...inputFocusProps}
                    />
                    <FloatingInput
                        id="login-password"
                        label="Password"
                        type="password"
                        autoComplete="current-password"
                        required
                        className={inputClass}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        {...inputFocusProps}
                    />
                    <button
                        type="submit"
                        {...submitButtonProps}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition"
                    >
                        Log In
                    </button>
                </form>
                {!hideBelowButton && (
                    <>
                        {/* OAuth Sign-In Option */}
                        <div className="mt-3 flex flex-col items-center">
                            <div className="w-full flex items-center gap-3 my-2.5 text-xs text-slate-400">
                                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                                <span className="whitespace-nowrap">or continue with</span>
                                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                            </div>
                            <OAuthButtons mode="signin" />
                        </div>

                        <p className="mt-3.5 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                            New to Utkal Campus?{' '}
                            <Link to="/register" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                                Register
                            </Link>
                        </p>
                    </>
                )}
            </div>

            {!hideBelowButton && (
                <div className="max-w-sm w-full shrink-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5 text-center">
                        Dev Accounts
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                        {DEV_ACCOUNTS.map((account) => (
                            <button
                                key={account.id}
                                type="button"
                                onClick={() => handleDevLogin(account)}
                                className="px-3 py-1.5 rounded-full text-xs font-medium bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 dark:bg-slate-900 dark:hover:bg-indigo-950 dark:text-slate-300 dark:hover:text-indigo-300 shadow-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
                            >
                                {account.name}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
