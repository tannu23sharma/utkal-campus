import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import api from '../api/axios';
import ThemeToggle from '../components/ThemeToggle';
import DepartmentSelect from '../components/DepartmentSelect';

export default function Register() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        fullName: '',
        email: '',
        password: '',
        department: 'Computer Science & Applications',
        courseName: '',
        admissionYear: '',
        passoutYear: '',
        studyYear: '1st Year',
    });
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            const { data } = await api.post('/auth/register', {
                ...form,
                semester: 1,
            });
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data));
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Registration failed. Check all fields.');
        }
    };

    const handleGoogleSuccess = async (credentialResponse) => {
        setError('');
        try {
            const { data } = await api.post('/auth/google', {
                credential: credentialResponse.credential,
                mode: 'REGISTER',
            });
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data));
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Google sign-up failed');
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
                            Join Utkal Campus
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                            Vani Vihar student network &amp; academic hub
                        </p>
                    </div>
                    <ThemeToggle />
                </div>

                {error && (
                    <div className="mt-4 p-3 text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <input
                        type="text"
                        placeholder="Full Name"
                        required
                        className={inputClass}
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    />
                    <input
                        type="email"
                        placeholder="University Email"
                        required
                        className={inputClass}
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                    <input
                        type="password"
                        placeholder="Password (min 8 characters)"
                        required
                        minLength={8}
                        className={inputClass}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                    <DepartmentSelect
                        value={form.department}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                        className={inputClass}
                    />
                    <input
                        type="text"
                        placeholder="Course Name (e.g. B.Sc. Computer Science, MCA)"
                        required
                        className={inputClass}
                        value={form.courseName}
                        onChange={(e) => setForm({ ...form, courseName: e.target.value })}
                    />
                    <div className="grid grid-cols-3 gap-2">
                        <input
                            type="number"
                            placeholder="Admission Yr"
                            required
                            min="2000"
                            max="2035"
                            className={inputClass}
                            value={form.admissionYear}
                            onChange={(e) => setForm({ ...form, admissionYear: e.target.value })}
                        />
                        <input
                            type="number"
                            placeholder="Pass Out Yr"
                            required
                            min="2000"
                            max="2040"
                            className={inputClass}
                            value={form.passoutYear}
                            onChange={(e) => setForm({ ...form, passoutYear: e.target.value })}
                        />
                        <select
                            className={inputClass}
                            value={form.studyYear}
                            onChange={(e) => setForm({ ...form, studyYear: e.target.value })}
                        >
                            {['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'].map((yr) => (
                                <option key={yr} value={yr}>{yr}</option>
                            ))}
                        </select>
                    </div>
                    <button
                        type="submit"
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition"
                    >
                        Create Account
                    </button>
                </form>

                <div className="mt-4 flex flex-col items-center">
                    <div className="w-full flex items-center gap-2 my-3 text-xs text-slate-400">
                        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                        <span>OR</span>
                        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                    </div>
                    <GoogleLogin
                        onSuccess={handleGoogleSuccess}
                        onError={() => setError('Google Sign-Up popup closed or failed')}
                    />
                </div>

                <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
                    Already registered?{' '}
                    <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline">
                        Log in
                    </Link>
                </p>
            </div>
        </div>
    );
}
