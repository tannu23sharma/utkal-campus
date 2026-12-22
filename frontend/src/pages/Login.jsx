import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import api from '../api/axios';
import ThemeToggle from '../components/ThemeToggle';

const DEV_ACCOUNTS = [
    {
        id: 'dev-bironchi',
        name: 'Bironchi Kulesika',
        email: 'bironchi.kulesika@utkal.ac.in',
        password: 'password123',
        bio: 'MCA Semester 3 | Full-stack & systems enthusiast. Always up for hackathons and campus tech.',
        linkedin: 'https://linkedin.com/in/bironchi-kulesika',
        twitter: 'https://x.com/bironchi_dev',
        website: 'https://bironchi.dev',
    },
    {
        id: 'dev-tanu',
        name: 'Tanu Sharma',
        email: 'tanu.sharma@utkal.ac.in',
        password: 'password123',
        bio: 'CS & Applications | AI/ML study group lead. Sharing notes, PYQs, and PyTorch tips.',
        linkedin: 'https://linkedin.com/in/tanu-sharma-cs',
        instagram: 'https://instagram.com/tanu.sharma.ai',
        website: 'https://tanusharma.dev',
    },
];

export default function Login() {
    const navigate = useNavigate();
    const [error, setError] = useState('');

    const handleDevLogin = async (account) => {
        setError('');
        localStorage.removeItem('token');
        try {
            const { data } = await api.post('/auth/login', {
                email: account.email,
                password: account.password,
            });
            localStorage.setItem('token', data.token);
            localStorage.setItem(
                'user',
                JSON.stringify({
                    ...data,
                    bio: data.bio || account.bio,
                    linkedin: data.linkedin || account.linkedin,
                    instagram: data.instagram || account.instagram,
                    twitter: data.twitter || account.twitter,
                    website: data.website || account.website,
                })
            );
            navigate('/');
        } catch (err) {
            const status = err.response?.status ? `(${err.response.status}) ` : '';
            const msg = err.response?.data?.error || err.response?.data?.message || err.message || 'Dev account login failed';
            setError(`${status}${msg}`);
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
                'user',
                JSON.stringify({
                    ...data,
                    bio: data.bio || account.bio,
                    linkedin: data.linkedin || account.linkedin,
                    instagram: data.instagram || account.instagram,
                    twitter: data.twitter || account.twitter,
                    website: data.website || account.website,
                })
            );
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Google login failed');
        }
    };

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

                <div className="mt-6 flex flex-col items-center">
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
