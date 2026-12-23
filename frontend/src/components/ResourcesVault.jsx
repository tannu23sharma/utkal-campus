import { useEffect, useMemo, useState } from 'react';
import { FolderLinearIcon } from '@solar-icons/react';
import ConfirmModal from './ConfirmModal';
import api from '../api/axios';
import ResourceCard from './ResourceCard';
import { ResourcesSkeleton } from './Skeletons';

const CATEGORY_LABELS = {
    PYQ: 'Previous Year Questions (PYQs)',
    NOTES: 'Class Notes',
    SYLLABUS: 'Syllabus & Lecture Materials',
};

function truncateMiddle(label, maxChars = 16) {
    if (!label || label.length <= maxChars) return label;
    const keep = Math.floor((maxChars - 3) / 2);
    return `${label.slice(0, keep)}...${label.slice(-keep)}`;
}

export default function ResourcesVault({ searchQuery = '' }) {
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

    const [pendingDeleteId, setPendingDeleteId] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const handleDelete = (id) => {
        setPendingDeleteId(id);
    };

    const confirmDelete = async () => {
        if (!pendingDeleteId) return;
        setDeleting(true);
        try {
            await api.delete(`/resources/${pendingDeleteId}`);
            setResources((prev) => prev.filter((r) => r.id !== pendingDeleteId));
            setPendingDeleteId(null);
        } finally {
            setDeleting(false);
        }
    };

    // Derived folder levels
    const filteredResources = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return resources;
        return resources.filter(
            (r) =>
                (r.title || '').toLowerCase().includes(q) ||
                (r.department || '').toLowerCase().includes(q) ||
                (r.subjectName || '').toLowerCase().includes(q) ||
                (r.academicYear || '').toLowerCase().includes(q)
        );
    }, [resources, searchQuery]);

    const departments = useMemo(() => {
        const map = {};
        filteredResources.forEach((r) => {
            const dept = r.department || 'General';
            map[dept] = (map[dept] || 0) + 1;
        });
        return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
    }, [filteredResources]);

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
        if (!selectedDept || !selectedYear) return [];
        const map = {};
        resources
            .filter(
                (r) =>
                    (r.department || 'General') === selectedDept &&
                    (r.academicYear?.trim() || 'Unspecified Year') === selectedYear
            )
            .forEach((r) => {
                const subj = (r.subjectName || 'General').trim();
                map[subj] = (map[subj] || 0) + 1;
            });
        return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
    }, [resources, selectedDept, selectedYear]);

    const subjectResources = useMemo(() => {
        if (!selectedDept || !selectedYear || !selectedSubject) return [];
        return resources.filter(
            (r) =>
                (r.department || 'General') === selectedDept &&
                (r.academicYear?.trim() || 'Unspecified Year') === selectedYear &&
                (r.subjectName || 'General').trim() === selectedSubject
        );
    }, [resources, selectedDept, selectedYear, selectedSubject]);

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
            <nav aria-label="Breadcrumb" className="flex items-center flex-nowrap min-w-0 overflow-hidden gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <button
                    type="button"
                    onClick={() => resetToLevel(0)}
                    className={`shrink-0 hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                        !selectedDept ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                    }`}
                >
                    Departments
                </button>
                {selectedDept && (
                    <>
                        <span className="shrink-0">/</span>
                        <button
                            type="button"
                            onClick={() => resetToLevel(1)}
                            title={selectedDept}
                            aria-label={selectedDept}
                            className={`min-w-0 whitespace-nowrap hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                                !selectedYear ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                            }`}
                        >
                            {truncateMiddle(selectedDept, 16)}
                        </button>
                    </>
                )}
                {selectedYear && (
                    <>
                        <span className="shrink-0">/</span>
                        <button
                            type="button"
                            onClick={() => resetToLevel(2)}
                            title={selectedYear}
                            aria-label={selectedYear}
                            className={`shrink-0 whitespace-nowrap hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                                !selectedSubject ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                            }`}
                        >
                            {truncateMiddle(selectedYear, 12)}
                        </button>
                    </>
                )}
                {selectedSubject && (
                    <>
                        <span className="shrink-0">/</span>
                        <span
                            title={selectedSubject}
                            aria-label={selectedSubject}
                            className="min-w-0 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100"
                        >
                            {truncateMiddle(selectedSubject, 18)}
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
                                <FolderLinearIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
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
                /* Level 2: Academic Years (Folder-style) */
                <div className="space-y-1">
                    {academicYears.map(([yr]) => (
                        <button
                            key={yr}
                            type="button"
                            onClick={() => setSelectedYear(yr)}
                            className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <FolderLinearIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {yr}
                                </span>
                            </div>
                            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0">
                                ›
                            </span>
                        </button>
                    ))}
                </div>
            ) : !selectedSubject ? (
                /* Level 3: Subjects */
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
            <ConfirmModal
                isOpen={Boolean(pendingDeleteId)}
                title="Delete this document?"
                message="This action cannot be undone."
                cancelLabel="Keep document"
                confirmLabel="Delete document"
                destructive
                loading={deleting}
                onCancel={() => setPendingDeleteId(null)}
                onConfirm={confirmDelete}
            />
        </div>
    );
}
