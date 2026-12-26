import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { FloatingInput } from '../components/FloatingField';
import OAuthButtons from '../components/OAuthButtons';
import { useAuthKeyboardFocus } from '../utils/useAuthKeyboardFocus';
import { setAuthSession } from '../utils/authSession';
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
            setAuthSession(data);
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
        </div>
    );
}
