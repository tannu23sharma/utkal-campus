import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AltArrowLeftLinearIcon } from '@solar-icons/react';
import api from '../api/axios';
import { useSmartBack } from '../utils/useSmartBack';
import { useToast } from '../context/ToastContext';
import CourseSelect from '../components/CourseSelect';
import YearDialer from '../components/YearDialer';
import ConfirmModal from '../components/ConfirmModal';

const CURRENT_YEAR = new Date().getFullYear();
const MIN_YEAR = CURRENT_YEAR - 7;
const MAX_PASSING_YEAR = CURRENT_YEAR + 7;
const COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;

export default function EditProfile() {
    const navigate = useNavigate();
    const toast = useToast();
    const storedForBack = JSON.parse(localStorage.getItem('user') || '{}');
    const ownProfilePath = storedForBack?.username
        ? `/@${encodeURIComponent(storedForBack.username)}`
        : '/profile';
    const goBack = useSmartBack(ownProfilePath);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [confirmNameOpen, setConfirmNameOpen] = useState(false);

    const [initial, setInitial] = useState({
        fullName: '',
        bio: '',
        courseId: null,
        course: '',
        startingYear: String(CURRENT_YEAR),
        passingOutYear: String(CURRENT_YEAR + 4),
    });

    const [fullName, setFullName] = useState('');
    const [bio, setBio] = useState('');
    const [courseId, setCourseId] = useState(null);
    const [course, setCourse] = useState('');
    const [startingYear, setStartingYear] = useState(String(CURRENT_YEAR));
    const [passingOutYear, setPassingOutYear] = useState(String(CURRENT_YEAR + 4));
    const [nameChangedAt, setNameChangedAt] = useState(null);

    useEffect(() => {
        const load = async () => {
            try {
                const { data } = await api.get('/profile');
                const loaded = {
                    fullName: data.fullName || '',
                    bio: data.bio || '',
                    courseId: data.courseId || null,
                    course: data.course || '',
                    startingYear: data.startingYear ? String(data.startingYear) : String(CURRENT_YEAR),
                    passingOutYear: data.passingOutYear ? String(data.passingOutYear) : String(CURRENT_YEAR + 4),
                };
                setInitial(loaded);
                setFullName(loaded.fullName);
                setBio(loaded.bio);
                setCourseId(loaded.courseId);
                setCourse(loaded.course);
                setStartingYear(loaded.startingYear);
                setPassingOutYear(loaded.passingOutYear);
                setNameChangedAt(data.nameChangedAt || null);
            } catch {
                toast.error('Failed to load profile.');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const nextAllowedDate = nameChangedAt
        ? new Date(new Date(nameChangedAt).getTime() + COOLDOWN_MS)
        : null;
    const isNameLocked = Boolean(nextAllowedDate && nextAllowedDate.getTime() > Date.now());
    const nameModified = fullName.trim() !== initial.fullName.trim();

    const hasChanges =
        nameModified ||
        bio.trim() !== initial.bio.trim() ||
        courseId !== initial.courseId ||
        startingYear !== initial.startingYear ||
        passingOutYear !== initial.passingOutYear;

    const performSave = async () => {
        if (course.trim() && !courseId) {
            toast.error('Please select an official Utkal University course.');
            return;
        }
        setSaving(true);
        try {
            const { data } = await api.put('/profile', {
                fullName: fullName.trim(),
                bio: bio.trim() || null,
                courseId,
                startingYear: startingYear ? Number(startingYear) : null,
                passingOutYear: passingOutYear ? Number(passingOutYear) : null,
            });
            const stored = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem(
                'user',
                JSON.stringify({
                    ...stored,
                    fullName: data.fullName,
                    departmentId: data.departmentId,
                    department: data.department,
                    courseId: data.courseId,
                    course: data.course,
                    startingYear: data.startingYear,
                    passingOutYear: data.passingOutYear,
                })
            );
            window.dispatchEvent(new Event('user-updated'));
            toast.success('Profile updated.');
            navigate('/profile', { replace: true });
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to update profile.';
            toast.error(msg);
        } finally {
            setSaving(false);
            setConfirmNameOpen(false);
        }
    };

    const handleSave = (e) => {
        e.preventDefault();
        if (!fullName.trim()) {
            toast.error('Name is required.');
            return;
        }
        if (nameModified) {
            setConfirmNameOpen(true);
            return;
        }
        performSave();
    };

    const boxInputClass =
        'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 pt-5 pb-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors';

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors overflow-x-hidden">
            <form onSubmit={handleSave} className="max-w-xl mx-auto">
                <header className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={goBack}
                            aria-label="Back"
                            className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            <AltArrowLeftLinearIcon className="w-5 h-5" />
                        </button>
                        <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                            Edit Profile
                        </h1>
                    </div>
                    <button
                        type="submit"
                        disabled={!hasChanges || saving || loading}
                        className="min-h-[36px] px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold rounded-full transition"
                    >
                        {saving ? 'Saving...' : 'Save'}
                    </button>
                </header>

                {loading ? (
                    <div className="px-4 py-6 space-y-6 animate-pulse">
                        <div className="h-10 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-10 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-10 rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                ) : (
                    <div className="px-4 py-5 space-y-4">
                        <div>
                            <div className="relative">
                                <input
                                    id="edit-name"
                                    type="text"
                                    placeholder=" "
                                    value={fullName}
                                    disabled={isNameLocked}
                                    onChange={(e) => setFullName(e.target.value)}
                                    className={`peer ${boxInputClass} ${
                                        isNameLocked ? 'opacity-60 cursor-not-allowed' : ''
                                    }`}
                                    required
                                />
                                <label
                                    htmlFor="edit-name"
                                    className="pointer-events-none absolute left-3.5 top-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 transition-all peer-placeholder-shown:top-3.5 peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal peer-focus:top-1.5 peer-focus:text-[11px] peer-focus:font-medium peer-focus:text-indigo-600 dark:peer-focus:text-indigo-400"
                                >
                                    Name
                                </label>
                            </div>
                            {isNameLocked && nextAllowedDate && (
                                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                    Name can be changed again on {nextAllowedDate.toLocaleDateString()}.
                                </p>
                            )}
                        </div>

                        <div>
                            <div className="relative">
                                <textarea
                                    id="edit-bio"
                                    rows={3}
                                    maxLength={160}
                                    placeholder=" "
                                    value={bio}
                                    onChange={(e) => setBio(e.target.value)}
                                    className={`peer ${boxInputClass} resize-none`}
                                />
                                <label
                                    htmlFor="edit-bio"
                                    className="pointer-events-none absolute left-3.5 top-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 transition-all peer-placeholder-shown:top-3.5 peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal peer-focus:top-1.5 peer-focus:text-[11px] peer-focus:font-medium peer-focus:text-indigo-600 dark:peer-focus:text-indigo-400"
                                >
                                    Bio
                                </label>
                            </div>
                            <div className="mt-1 min-h-[16px] flex justify-end">
                                {bio.length >= 136 && (
                                    <span
                                        className={`text-[11px] tabular-nums ${
                                            bio.length >= 150
                                                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                                : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        {bio.length}/160
                                    </span>
                                )}
                            </div>
                        </div>

                        <CourseSelect
                            id="edit-course"
                            label="Course / Programme"
                            value={course}
                            onChange={(e) => {
                                setCourse(e.target.value);
                                setCourseId(e.target.courseId ?? null);
                            }}
                            className={boxInputClass}
                        />

                        <div className="pt-2 grid grid-cols-2 gap-6">
                            <YearDialer
                                label="From"
                                minYear={MIN_YEAR}
                                maxYear={CURRENT_YEAR}
                                value={startingYear}
                                onChange={setStartingYear}
                            />
                            <YearDialer
                                label="To"
                                minYear={MIN_YEAR}
                                maxYear={MAX_PASSING_YEAR}
                                value={passingOutYear}
                                onChange={setPassingOutYear}
                            />
                        </div>
                    </div>
                )}
            </form>

            <ConfirmModal
                isOpen={confirmNameOpen}
                title="Change your name?"
                message="Once saved, your name cannot be changed for the next 14 days."
                cancelLabel="Keep old name"
                confirmLabel="Save new name"
                loading={saving}
                onCancel={() => setConfirmNameOpen(false)}
                onConfirm={performSave}
            />
        </div>
    );
}
