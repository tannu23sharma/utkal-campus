import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import DepartmentSelect from '../components/DepartmentSelect';
import ThemeToggle from '../components/ThemeToggle';

export default function CompleteProfile() {
    const navigate = useNavigate();
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');

    const [fullName, setFullName] = useState(storedUser.fullName || '');
    const [department, setDepartment] = useState('Computer Science & Applications');
    const [course, setCourse] = useState('');
    const [startingYear, setStartingYear] = useState('');
    const [passingOutYear, setPassingOutYear] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        const start = startingYear ? Number(startingYear) : null;
        const end = passingOutYear ? Number(passingOutYear) : null;
        if (start && end && end < start) {
            setError('Year of Passing Out must be greater than or equal to Starting Year.');
            return;
        }
        setSaving(true);
        setError('');
        try {
            const { data } = await api.put('/profile', {
                fullName,
                department,
                course: course.trim() || null,
                startingYear: start,
                passingOutYear: end,
            });

            localStorage.setItem(
                'user',
                JSON.stringify({
                    ...storedUser,
                    fullName: data.fullName,
                    department: data.department,
                    course: data.course,
                    startingYear: data.startingYear,
                    passingOutYear: data.passingOutYear,
                    profileCompleted: true,
                })
            );
            navigate('/', { replace: true });
        } catch {
            setError('Could not save your details. Please try again.');
        } finally {
            setSaving(false);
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
                            Complete Your Profile
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                            Tell us your Utkal University department and course details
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
                    <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                            Full Name
                        </label>
                        <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                            Department / Programme
                        </label>
                        <DepartmentSelect
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                            Course
                        </label>
                        <input
                            type="text"
                            placeholder="Course"
                            value={course}
                            onChange={(e) => setCourse(e.target.value)}
                            className={inputClass}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                                Starting Year
                            </label>
                            <input
                                type="number"
                                placeholder="2024"
                                min={1950}
                                max={2100}
                                value={startingYear}
                                onChange={(e) => setStartingYear(e.target.value)}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                                Year of Passing Out
                            </label>
                            <input
                                type="number"
                                placeholder="2028"
                                min={1950}
                                max={2100}
                                value={passingOutYear}
                                onChange={(e) => setPassingOutYear(e.target.value)}
                                className={inputClass}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={saving}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm transition"
                    >
                        {saving ? 'Saving...' : 'Continue to Utkal Campus'}
                    </button>
                </form>
            </div>
        </div>
    );
}
