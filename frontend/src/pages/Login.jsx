import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import api from '../api/axios';
import ThemeToggle from '../components/ThemeToggle';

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
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            const { data } = await api.post('/auth/login', { email, password });
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data));
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.response?.data?.error || 'Invalid email or password');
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

    const handleGoogleSuccess = async (credentialResponse) => {
        setError('');
        try {
            const { data } = await api.post('/auth/google', {
                credential: credentialResponse.credential,
                mode: 'LOGIN',
            });
            localStorage.setItem('token', data.token);
            localStorage.setItem(
                'user', JSON.stringify(data)
            );
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.response?.data?.error || 'Google login failed');
        }
    };
    const inputClass =
        'w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm';

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 transition-colors">
            <div className="max-w-md w-full bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
                <div className="flex items-start justify-between gap-2">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                            Welcome back
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                            Sign in to Utkal Campus
                        </p>
                    </div>
                    <ThemeToggle />
                </div>

                {error && (
                    <div className="mt-4 p-3 text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg">
                        {error}
                    </div>
                )}
                {/* Email & Password Form */}
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <input
                        type="email"
                        placeholder="University Email"
                        required
                        className={inputClass}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        required
                        className={inputClass}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                        type="submit"
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition"
                    >
                        Log In
                    </button>
                </form>
                {/* Google Sign-In Option */}
                <div className="mt-4 flex flex-col items-center">
                    <div className="w-full flex items-center gap-2 my-3 text-xs text-slate-400">
                        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                        <span>OR</span>
                        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                    </div>
                   <GoogleLogin
                        onSuccess={handleGoogleSuccess}
                        onError={() => setError('Google Sign-In popup closed or failed')}
                    />
                </div>

                <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
                    New to Utkal Campus?{' '}
                    <Link to="/register" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                        Register
                    </Link>
                </p>

                <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5 text-center">
                        Dev Accounts (Instant Login)
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                        {DEV_ACCOUNTS.map((account) => (
                            <button
                                key={account.id}
                                type="button"
                                onClick={() => handleDevLogin(account)}
                                className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 dark:bg-slate-800 dark:hover:bg-indigo-950 dark:text-slate-300 dark:hover:text-indigo-300 border border-slate-200 dark:border-slate-700 transition"
                            >
                                {account.name}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
