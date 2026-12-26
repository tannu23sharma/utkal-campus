import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AltArrowLeftLinearIcon } from '@solar-icons/react';
import api from '../api/axios';
import { FloatingInput } from '../components/FloatingField';
import OAuthButtons from '../components/OAuthButtons';
import { useAuthKeyboardFocus } from '../utils/useAuthKeyboardFocus';
import { useToast } from '../context/ToastContext';

export default function Register() {
    const toast = useToast();
    const [step, setStep] = useState(1);
    const [form, setForm] = useState({
        fullName: '',
        email: '',
        password: '',
        confirmPassword: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [pendingEmail, setPendingEmail] = useState('');
    const [resending, setResending] = useState(false);
    const { hideBelowButton, inputFocusProps, submitButtonProps } = useAuthKeyboardFocus();

    useEffect(() => {
        const prev = document.title;
        document.title = 'Sign up';
        return () => {
            document.title = prev;
        };
    }, []);

    const handleStep1 = (e) => {
        e.preventDefault();
        const name = form.fullName.trim();
        const email = form.email.trim();
        if (!name) {
            toast.error('Please enter your full name.');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            toast.error('Please enter a valid email address.');
            return;
        }
        setStep(2);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting) return;
        if (form.password.length < 8) {
            toast.error('Password must be at least 8 characters.');
            return;
        }
        if (form.password !== form.confirmPassword) {
            toast.error('Passwords do not match.');
            return;
        }
        setSubmitting(true);
        try {
            const { data } = await api.post('/auth/register', {
                fullName: form.fullName.trim(),
                email: form.email.trim(),
                password: form.password,
            });
            setPendingEmail(data?.email || form.email.trim().toLowerCase());
        } catch (err) {
            toast.error(err.response?.data?.error || 'Registration failed. Check all fields.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleResend = async () => {
        if (!pendingEmail || resending) return;
        setResending(true);
        try {
            const { data } = await api.post('/auth/resend-confirmation', { email: pendingEmail });
            toast.success(data?.message || 'Confirmation email sent.');
        } catch (err) {
            toast.error(err.response?.data?.error || 'Could not resend confirmation email.');
        } finally {
            setResending(false);
        }
    };

    const inputClass =
        '!bg-white dark:!bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:focus:ring-indigo-400/40';

    if (pendingEmail) {
        return (
            <div className="h-dvh overflow-hidden flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-5 py-2 transition-colors">
                <div className="max-w-sm w-full min-h-0 space-y-3.5">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                            Check your email
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 break-words">
                            We sent a confirmation link to{' '}
                            <span className="font-medium text-slate-800 dark:text-slate-200 break-all">
                                {pendingEmail}
                            </span>
                            . Confirm your email to activate your account.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={handleResend}
                        disabled={resending}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium rounded-lg text-sm transition"
                    >
                        {resending ? 'Sending...' : 'Resend confirmation email'}
                    </button>

                    <p className="text-center text-sm text-slate-600 dark:text-slate-400">
                        Already confirmed?{' '}
                        <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                            Log in
                        </Link>
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="h-dvh overflow-hidden flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-5 py-2 transition-colors">
            <div className="max-w-sm w-full min-h-0">
                <div className="flex items-start gap-2 min-w-0">
                    {step === 2 && (
                        <button
                            type="button"
                            onClick={() => setStep(1)}
                            aria-label="Back to step 1"
                            className="mt-0.5 -ml-2 w-8 h-8 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                        >
                            <AltArrowLeftLinearIcon className="w-5 h-5" />
                        </button>
                    )}
                    <div className="min-w-0">
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                            {step === 1 ? 'Join Utkal Campus' : 'Set your password'}
                        </h1>
                        {step === 2 && (
                            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                {form.email.trim()}
                            </p>
                        )}
                    </div>
                </div>

                {step === 1 ? (
                    <>
                        <form onSubmit={handleStep1} className="mt-4 space-y-3">
                            <FloatingInput
                                id="reg-full-name"
                                label="Name"
                                type="text"
                                autoComplete="name"
                                required
                                className={inputClass}
                                value={form.fullName}
                                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                                {...inputFocusProps}
                            />
                            <FloatingInput
                                id="reg-email"
                                label="Email ID"
                                type="email"
                                autoComplete="email"
                                required
                                className={inputClass}
                                value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                                {...inputFocusProps}
                            />
                            <button
                                type="submit"
                                {...submitButtonProps}
                                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition"
                            >
                                Continue
                            </button>
                        </form>

                        {!hideBelowButton && (
                            <div className="mt-2 flex flex-col items-center">
                                <div className="w-full flex items-center gap-3 my-1.5 text-xs text-slate-400">
                                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                                    <span className="whitespace-nowrap">or continue with</span>
                                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                                </div>
                                <OAuthButtons mode="signup" />
                            </div>
                        )}
                    </>
                ) : (
                    <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                        <FloatingInput
                            id="reg-password"
                            label="Password (min 8 characters)"
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={8}
                            className={inputClass}
                            value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            {...inputFocusProps}
                        />
                        <FloatingInput
                            id="reg-confirm-password"
                            label="Confirm Password"
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={8}
                            className={inputClass}
                            value={form.confirmPassword}
                            onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                            {...inputFocusProps}
                        />
                        <button
                            type="submit"
                            disabled={submitting}
                            {...submitButtonProps}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium rounded-lg text-sm transition"
                        >
                            {submitting ? 'Creating Account...' : 'Create Account'}
                        </button>
                    </form>
                )}

                {!hideBelowButton && (
                    <p className="mt-3.5 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        Already registered?{' '}
                        <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                            Log in
                        </Link>
                    </p>
                )}
            </div>
        </div>
    );
}
