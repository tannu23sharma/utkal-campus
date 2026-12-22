import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import ResourceCard from './ResourceCard';
import { ResourcesSkeleton } from './Skeletons';

const CATEGORY_LABELS = {
    PYQ: 'Previous Year Questions (PYQs)',
    NOTES: 'Class Notes',
    SYLLABUS: 'Syllabus & Lecture Materials',
};

export default function ResourcesVault() {
    const [resources, setResources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Folder navigation hierarchy: Department -> Academic Year -> Semester -> Subject -> Resources
    const [selectedDept, setSelectedDept] = useState(null);
    const [selectedYear, setSelectedYear] = useState(null);
    const [selectedSem, setSelectedSem] = useState(null);
    const [selectedSubject, setSelectedSubject] = useState(null);

    const fetchResources = async () => {
        setLoading(true);
        setError('');
        try {
            const { data } = await api.get('/resources');
            setResources(data);
        } catch {
            setError('Failed to load resources.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchResources();
    }, []);

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this document?')) return;
        await api.delete(`/resources/${id}`);
        setResources((prev) => prev.filter((r) => r.id !== id));
    };

    // Derived folder levels
    const departments = useMemo(() => {
        const map = {};
        resources.forEach((r) => {
            const dept = r.department || 'General';
            map[dept] = (map[dept] || 0) + 1;
        });
        return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
    }, [resources]);

    const academicYears = useMemo(() => {
        if (!selectedDept) return [];
        const map = {};
        resources
            .filter((r) => (r.department || 'General') === selectedDept)
            .forEach((r) => {
                const yr = r.academicYear?.trim() || 'Unspecified Year';
                map[yr] = (map[yr] || 0) + 1;
            });
        return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
    }, [resources, selectedDept]);

    const semesters = useMemo(() => {
        if (!selectedDept || !selectedYear) return [];
        const map = {};
        resources
            .filter(
                (r) =>
                    (r.department || 'General') === selectedDept &&
                    (r.academicYear?.trim() || 'Unspecified Year') === selectedYear
            )
            .forEach((r) => {
                const sem = r.semester ? `Semester ${r.semester}` : 'General';
                map[sem] = (map[sem] || 0) + 1;
            });
        return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
    }, [resources, selectedDept, selectedYear]);

    const subjects = useMemo(() => {
        if (!selectedDept || !selectedYear || !selectedSem) return [];
        const map = {};
        resources
            .filter(
                (r) =>
                    (r.department || 'General') === selectedDept &&
                    (r.academicYear?.trim() || 'Unspecified Year') === selectedYear &&
                    (r.semester ? `Semester ${r.semester}` : 'General') === selectedSem
            )
            .forEach((r) => {
                const subj = (r.subjectName || 'General').trim();
                map[subj] = (map[subj] || 0) + 1;
            });
        return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
    }, [resources, selectedDept, selectedYear, selectedSem]);

    const subjectResources = useMemo(() => {
        if (!selectedDept || !selectedYear || !selectedSem || !selectedSubject) return [];
        return resources.filter(
            (r) =>
                (r.department || 'General') === selectedDept &&
                (r.academicYear?.trim() || 'Unspecified Year') === selectedYear &&
                (r.semester ? `Semester ${r.semester}` : 'General') === selectedSem &&
                (r.subjectName || 'General').trim() === selectedSubject
        );
    }, [resources, selectedDept, selectedYear, selectedSem, selectedSubject]);

    const groupedByType = useMemo(() => {
        return subjectResources.reduce((acc, doc) => {
            const key = CATEGORY_LABELS[doc.type] || 'Other Study Materials';
            if (!acc[key]) acc[key] = [];
            acc[key].push(doc);
            return acc;
        }, {});
    }, [subjectResources]);

    const resetToLevel = (level) => {
        if (level === 0) {
            setSelectedDept(null);
            setSelectedYear(null);
            setSelectedSem(null);
            setSelectedSubject(null);
        } else if (level === 1) {
            setSelectedYear(null);
            setSelectedSem(null);
            setSelectedSubject(null);
        } else if (level === 2) {
            setSelectedSem(null);
            setSelectedSubject(null);
        } else if (level === 3) {
            setSelectedSubject(null);
        }
    };

    return (
        <div className="space-y-4">
            {/* Breadcrumb Navigation */}
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <button
                    type="button"
                    onClick={() => resetToLevel(0)}
                    className={`hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                        !selectedDept ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                    }`}
                >
                    Departments
                </button>
                {selectedDept && (
                    <>
                        <span>/</span>
                        <button
                            type="button"
                            onClick={() => resetToLevel(1)}
                            className={`hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                                !selectedYear ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                            }`}
                        >
                            {selectedDept}
                        </button>
                    </>
                )}
                {selectedYear && (
                    <>
                        <span>/</span>
                        <button
                            type="button"
                            onClick={() => resetToLevel(2)}
                            className={`hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                                !selectedSem ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                            }`}
                        >
                            {selectedYear}
                        </button>
                    </>
                )}
                {selectedSem && (
                    <>
                        <span>/</span>
                        <button
                            type="button"
                            onClick={() => resetToLevel(3)}
                            className={`hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                                !selectedSubject ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                            }`}
                        >
                            {selectedSem}
                        </button>
                    </>
                )}
                {selectedSubject && (
                    <>
                        <span>/</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {selectedSubject}
                        </span>
                    </>
                )}
            </nav>

            {error && (
                <div className="p-3 text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg">
                    {error}
                </div>
            )}

            {loading ? (
                <ResourcesSkeleton count={5} />
            ) : resources.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                    No academic resources found.
                </p>
            ) : !selectedDept ? (
                /* Level 1: Departments */
                <div className="space-y-1">
                    {departments.map(([dept]) => (
                        <button
                            key={dept}
                            type="button"
                            onClick={() => setSelectedDept(dept)}
                            className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0">
                                    <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
                                </svg>
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {dept}
                                </span>
                            </div>
                            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0">
                                ›
                            </span>
                        </button>
                    ))}
                </div>
            ) : !selectedYear ? (
                /* Level 2: Academic Years (Timeline-style) */
                <div className="relative pl-5 space-y-2 border-l-2 border-indigo-200 dark:border-indigo-900 ml-2">
                    {academicYears.map(([yr]) => (
                        <button
                            key={yr}
                            type="button"
                            onClick={() => setSelectedYear(yr)}
                            className="relative w-full flex items-center justify-between py-3 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                        >
                            <span className="absolute -left-[27px] w-3 h-3 rounded-full bg-indigo-600 ring-4 ring-slate-50 dark:ring-slate-950" />
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {yr}
                            </span>
                            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                                ›
                            </span>
                        </button>
                    ))}
                </div>
            ) : !selectedSem ? (
                /* Level 3: Semesters */
                <div className="space-y-1">
                    {semesters.map(([sem]) => (
                        <button
                            key={sem}
                            type="button"
                            onClick={() => setSelectedSem(sem)}
                            className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                        >
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {sem}
                            </span>
                            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                                ›
                            </span>
                        </button>
                    ))}
                </div>
            ) : !selectedSubject ? (
                /* Level 4: Subjects */
                <div className="space-y-1">
                    {subjects.map(([subj]) => (
                        <button
                            key={subj}
                            type="button"
                            onClick={() => setSelectedSubject(subj)}
                            className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                        >
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {subj}
                            </span>
                            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                                ›
                            </span>
                        </button>
                    ))}
                </div>
            ) : (
                /* Level 5: Subject Resources */
                <div className="space-y-6">
                    {Object.entries(groupedByType).map(([catLabel, docs]) => (
                        <section key={catLabel} className="space-y-1">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2">
                                {catLabel}
                            </h3>
                            <div className="space-y-1">
                                {docs.map((doc) => (
                                    <ResourceCard
                                        key={doc.id}
                                        doc={doc}
                                        onDelete={() => handleDelete(doc.id)}
                                    />
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}
