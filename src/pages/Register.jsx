import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';

export default function Register() {
    const navigate = useNavigate();
    const [form, setForm] = useState({
        fullName: '',
        email: '',
        password: '',
        department: 'Computer Science',
        semester: 1,
    });
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            const { data } = await api.post('/auth/register', {
                ...form,
                semester: Number(form.semester),
            });
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data));
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Registration failed. Check all fields.');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
            <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                <h1 className="text-2xl font-bold text-slate-900">Join Utkal Campus</h1>
                <p className="text-sm text-slate-500 mt-1">Vani Vihar student network & academic hub</p>

                {error && <div className="mt-4 p-3 text-sm bg-red-50 text-red-700 rounded-lg">{error}</div>}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <input
                        type="text"
                        placeholder="Full Name"
                        required
                        className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    />
                    <input
                        type="email"
                        placeholder="University Email"
                        required
                        className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                    <input
                        type="password"
                        placeholder="Password (min 8 characters)"
                        required
                        minLength={8}
                        className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <select
                            className="px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                            value={form.department}
                            onChange={(e) => setForm({ ...form, department: e.target.value })}
                        >
                            <option>Computer Science</option>
                            <option>MCA</option>
                            <option>IMBA</option>
                            <option>Commerce</option>
                            <option>Physics</option>
                        </select>
                        <select
                            className="px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                            value={form.semester}
                            onChange={(e) => setForm({ ...form, semester: e.target.value })}
                        >
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                                <option key={sem} value={sem}>Semester {sem}</option>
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

                <p className="mt-5 text-center text-sm text-slate-600">
                    Already registered?{' '}
                    <Link to="/login" className="text-indigo-600 font-medium hover:underline">Log in</Link>
                </p>
            </div>
        </div>
    );
}
