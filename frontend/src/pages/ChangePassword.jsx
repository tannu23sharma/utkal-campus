import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AltArrowLeftLinearIcon } from '@solar-icons/react';
import api from '../api/axios';
import { FloatingInput } from '../components/FloatingField';

export default function ChangePassword() {
    const navigate = useNavigate();
    const [step, setStep] = useState(1); // 1 = Password entry, 2 = OTP confirmation
    const [email, setEmail] = useState('');
    const [hasPassword, setHasPassword] = useState(true);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [cooldown, setCooldown] = useState(0);
    const [sendingOtp, setSendingOtp] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');

    useEffect(() => {
        const prev = document.title;
        document.title = 'Change Password — Account Settings';
        return () => {
            document.title = prev;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        api.get('/auth/security')
            .then(({ data }) => {
                if (cancelled) return;
                setEmail(data.email || '');
                setHasPassword(Boolean(data.hasPassword));
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (cooldown <= 0) return;
        const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
        return () => clearTimeout(t);
    }, [cooldown]);

    const sendOtp = async () => {
        const payload = hasPassword ? { currentPassword } : {};
        const { data } = await api.post('/auth/security/password-otp', payload);
        setCooldown(30);
        setInfo(data?.message || 'Verification code sent to your email.');
    };

    const passwordRules = [
        { label: 'Be at least 8 characters long', met: newPassword.length >= 8 },
        {
            label: 'Include at least one uppercase and one lowercase letter',
            met: /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword),
        },
        { label: 'Include at least one number', met: /\d/.test(newPassword) },
        { label: 'Include at least one special character', met: /[^A-Za-z0-9]/.test(newPassword) },
    ];
    const allRulesMet = passwordRules.every((r) => r.met);
    const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
    const showMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
    const canSubmitStep1 =
        (!hasPassword || Boolean(currentPassword)) &&
        allRulesMet &&
        passwordsMatch &&
        !sendingOtp;

    const handleStep1Submit = async (e) => {
        e.preventDefault();
        if (sendingOtp) return;
        setError('');
        setInfo('');
        if (hasPassword && !currentPassword) {
            setError('Current password is required.');
            return;
        }
        if (!allRulesMet) {
            setError('Password does not meet all requirements.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        setSendingOtp(true);
        try {
            await sendOtp();
            setStep(2);
        } catch (err) {
            setError(err.response?.data?.error || 'Could not send verification code.');
        } finally {
            setSendingOtp(false);
        }
    };

    const handleResendOtp = async () => {
        if (sendingOtp || cooldown > 0) return;
        setSendingOtp(true);
        setError('');
        setInfo('');
        try {
            await sendOtp();
        } catch (err) {
            setError(err.response?.data?.error || 'Could not resend verification code.');
        } finally {
            setSendingOtp(false);
        }
    };

    const handleVerifyAndSave = async (e) => {
        e.preventDefault();
        if (submitting || otpCode.trim().length < 6) return;
        setSubmitting(true);
        setError('');
        try {
            const { data: verifyData } = await api.post('/auth/security/password-otp/verify', {
                code: otpCode.trim(),
            });
            await api.post('/auth/security/password', {
                verificationToken: verifyData.verificationToken,
                newPassword,
            });
            navigate('/account/settings?passwordUpdated=1', { replace: true });
        } catch (err) {
            setError(err.response?.data?.error || 'Invalid or expired verification code.');
            setSubmitting(false);
        }
    };

    const inputClass =
        '!bg-white dark:!bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:focus:ring-indigo-400/40';

    return (
        <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors overflow-x-hidden">
            <header className="sticky top-0 z-10 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur">
                <div className="max-w-md mx-auto px-4 h-14 flex items-center gap-3">
                    {step === 2 ? (
                        <button
                            type="button"
                            onClick={() => {
                                setError('');
                                setInfo('');
                                setStep(1);
                            }}
                            aria-label="Back to password entry"
                            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            <AltArrowLeftLinearIcon className="w-5 h-5" />
                        </button>
                    ) : (
                        <Link
                            to="/account/settings"
                            replace
                            aria-label="Back to Account Settings"
                            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            <AltArrowLeftLinearIcon className="w-5 h-5" />
                        </Link>
                    )}
                    <h1 className="text-base font-semibold">
                        {hasPassword ? 'Change Password' : 'Set Password'}
                    </h1>
                </div>
            </header>

            <main className="max-w-md mx-auto px-4 py-6 space-y-4">
                {step === 2 && (
                    <div>
                        <h2 className="text-lg font-bold">Confirm with OTP</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-all">
                            {`Enter the 6-digit code sent to ${email || 'your verified email'}.`}
                        </p>
                    </div>
                )}

                {error && (
                    <div className="p-3 text-xs bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 rounded-xl">
                        {error}
                    </div>
                )}

                {info && (
                    <div className="p-3 text-xs bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-xl">
                        {info}
                    </div>
                )}

                {step === 1 ? (
                    <form onSubmit={handleStep1Submit} className="space-y-3">
                        {hasPassword && (
                            <FloatingInput
                                id="current-password"
                                label="Current Password"
                                type="password"
                                autoComplete="current-password"
                                required
                                className={inputClass}
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                            />
                        )}
                        <FloatingInput
                            id="new-password"
                            label="New Password"
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={8}
                            className={inputClass}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                        />
                        <FloatingInput
                            id="confirm-new-password"
                            label="Confirm Password"
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={8}
                            className={inputClass}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                        {showMismatch && (
                            <p className="text-xs text-rose-600 dark:text-rose-400">
                                Passwords do not match.
                            </p>
                        )}
                        <ul className="space-y-1.5 pt-1" aria-label="Password requirements">
                            {passwordRules.map((rule) => (
                                <li
                                    key={rule.label}
                                    className={`flex items-center gap-2 text-xs transition-colors ${
                                        rule.met
                                            ? 'text-slate-900 dark:text-slate-100'
                                            : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                >
                                    <span
                                        aria-hidden="true"
                                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                            rule.met
                                                ? 'bg-emerald-600 dark:bg-emerald-500 text-white'
                                                : 'border border-slate-300 dark:border-slate-700 bg-transparent'
                                        }`}
                                    >
                                        {rule.met && (
                                            <svg className="w-2.5 h-2.5" viewBox="0 0 12 12" fill="none">
                                                <path
                                                    d="M2.5 6.2L4.8 8.5L9.5 3.5"
                                                    stroke="currentColor"
                                                    strokeWidth="1.8"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                        )}
                                    </span>
                                    <span>{rule.label}</span>
                                </li>
                            ))}
                        </ul>
                        <button
                            type="submit"
                            disabled={!canSubmitStep1}
                            className="w-full py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition"
                        >
                            {sendingOtp ? 'Sending OTP...' : 'Set Password'}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleVerifyAndSave} className="space-y-3">
                        <FloatingInput
                            id="otp-code"
                            label="6-digit OTP code"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            required
                            className={inputClass}
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        />
                        <button
                            type="submit"
                            disabled={submitting || otpCode.trim().length < 6}
                            className="w-full py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition"
                        >
                            {submitting ? 'Verifying...' : 'Confirm & Save Password'}
                        </button>
                        <button
                            type="button"
                            onClick={handleResendOtp}
                            disabled={sendingOtp || cooldown > 0}
                            className="w-full py-2.5 rounded-xl text-xs font-semibold bg-slate-200/80 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-50 transition"
                        >
                            {sendingOtp
                                ? 'Sending...'
                                : cooldown > 0
                                  ? `Resend OTP in ${cooldown}s`
                                  : 'Resend OTP'}
                        </button>
                    </form>
                )}
            </main>
        </div>
    );
}
