import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import DepartmentSelect from '../components/DepartmentSelect';
import { SEMESTERS } from '../constants/departments';

export default function EditProfile() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const [fullName, setFullName] = useState('');
    const [department, setDepartment] = useState('Computer Science & Applications');
    const [studyYear, setStudyYear] = useState('1st Year');
    const [semester, setSemester] = useState(1);

    useEffect(() => {
        const load = async () => {
            try {
                const { data } = await api.get('/profile');
                setFullName(data.fullName || '');
                setDepartment(data.department || 'Computer Science & Applications');
                setStudyYear(data.studyYear || '1st Year');
                setSemester(data.semester || 1);
            } catch {
                setError('Failed to load profile.');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const handleSave = async (e) => {
        e.preventDefault();
        setError('');
        if (!fullName.trim()) {
            setError('Display name is required.');
            return;
        }

        setSaving(true);
        try {
            const { data } = await api.put('/profile', {
                fullName: fullName.trim(),
                department,
                studyYear,
                semester: Number(semester),
            });
            const stored = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem(
                'user',
                JSON.stringify({
                    ...stored,
                    fullName: data.fullName,
                    department: data.department,
                    studyYear: data.studyYear,
                    semester: data.semester,
                })
            );
            window.dispatchEvent(new Event('user-updated'));
            navigate('/profile');
        } catch {
            setError('Failed to update profile.');
        } finally {
            setSaving(false);
        }
    };

    const inputClass =
        'w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <form onSubmit={handleSave} className="max-w-2xl mx-auto min-h-screen flex flex-col">
                <header className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
                    <button
                        type="button"
                        onClick={() => navigate('/profile')}
                        aria-label="Back to Profile"
                        className="p-2 -ml-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                            <path d="m15 18-6-6 6-6" />
                        </svg>
                    </button>
                    <span className="text-sm font-semibold">Edit Profile</span>
                    <button
                        type="submit"
                        disabled={saving || loading}
                        className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-full transition"
                    >
                        {saving ? 'Saving...' : 'Save'}
                    </button>
                </header>

                {loading ? (
                    <div className="p-4 space-y-4 animate-pulse">
                        <div className="h-10 rounded-lg bg-slate-200 dark:bg-slate-800" />
                        <div className="h-10 rounded-lg bg-slate-200 dark:bg-slate-800" />
                        <div className="h-10 rounded-lg bg-slate-200 dark:bg-slate-800" />
                    </div>
                ) : (
                    <div className="p-4 space-y-4">
                        {error && (
                            <div className="p-3 text-xs bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-lg">
                                {error}
                            </div>
                        )}

                        <input
                            type="text"
                            required
                            placeholder="Display Name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className={inputClass}
                        />

                        <DepartmentSelect
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            className={inputClass}
                        />

                        <div className="grid grid-cols-2 gap-3">
                            <select
                                value={studyYear}
                                onChange={(e) => setStudyYear(e.target.value)}
                                className={inputClass}
                            >
                                {['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'].map((yr) => (
                                    <option key={yr} value={yr}>{yr}</option>
                                ))}
                            </select>

                            <select
                                value={semester}
                                onChange={(e) => setSemester(Number(e.target.value))}
                                className={inputClass}
                            >
                                {SEMESTERS.map((sem) => (
                                    <option key={sem} value={sem}>Semester {sem}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                )}
            </form>
        </div>
    );
}
