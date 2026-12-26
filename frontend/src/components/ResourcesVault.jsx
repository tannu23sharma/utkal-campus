import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FolderLinearIcon } from '@solar-icons/react';
import ConfirmModal from './ConfirmModal';
import api from '../api/axios';
import ResourceCard from './ResourceCard';
import { ResourcesSkeleton } from './Skeletons';
import NewItemsPill from './NewItemsPill';
import { getFeedCache, setFeedCache } from '../utils/feedCache';
import { useToast } from '../context/ToastContext';
import { resourceFolderPath, resourcePath, slugify } from '../utils/routes';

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
    const navigate = useNavigate();
    const { courseSlug, yearSlug, subjectSlug } = useParams();
    const toast = useToast();
    const initialCached = getFeedCache('resources');
    const [resources, setResources] = useState(() => initialCached?.items || []);
    const [bufferedResources, setBufferedResources] = useState([]);
    const [loading, setLoading] = useState(() => !initialCached?.items);
    const resourcesRef = useRef(resources);
    resourcesRef.current = resources;

    const getCourseSlug = (r) => r.courseSlug || slugify(r.courseShortName || r.courseName, 'general');
    const getYearSlug = (r) => r.yearSlug || slugify(r.academicYear, 'unspecified-year');
    const getSubjectSlug = (r) => r.subjectSlug || slugify(r.subjectName, 'general');

    const fetchResources = async ({ background = false } = {}) => {
        const cached = getFeedCache('resources');
        if (!background && !cached?.items) {
            setLoading(true);
        }
        try {
            const { data } = await api.get('/resources');
            const list = Array.isArray(data) ? data : [];
            const current = resourcesRef.current;

            if (background && current.length > 0) {
                const existingIds = new Set(current.map((r) => r.id));
                const newer = list.filter((r) => !existingIds.has(r.id));
                if (newer.length > 0) {
                    setBufferedResources((prev) => {
                        const prevIds = new Set(prev.map((r) => r.id));
                        return [...newer.filter((r) => !prevIds.has(r.id)), ...prev];
                    });
                }
            } else {
                setResources(list);
                setFeedCache('resources', { items: list });
                setBufferedResources([]);
            }
        } catch (err) {
            if (resourcesRef.current.length === 0) {
                toast.error(err.response?.data?.message || 'Failed to load resources.');
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const cached = getFeedCache('resources');
        fetchResources({ background: Boolean(cached?.items) });
        const timer = setInterval(() => {
            if (document.visibilityState === 'visible') {
                fetchResources({ background: true });
            }
        }, 20000);
        return () => clearInterval(timer);
    }, []);

    const applyBufferedResources = () => {
        if (bufferedResources.length === 0) return;
        const existingIds = new Set(resources.map((r) => r.id));
        const merged = [...bufferedResources.filter((r) => !existingIds.has(r.id)), ...resources];
        setResources(merged);
        setFeedCache('resources', { items: merged });
        setBufferedResources([]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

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

    const filteredResources = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return resources;
        return resources.filter(
            (r) =>
                (r.title || '').toLowerCase().includes(q) ||
                (r.courseShortName || '').toLowerCase().includes(q) ||
                (r.courseName || '').toLowerCase().includes(q) ||
                (r.subjectName || '').toLowerCase().includes(q) ||
                (r.academicYear || '').toLowerCase().includes(q)
        );
    }, [resources, searchQuery]);

    const courses = useMemo(() => {
        const map = new Map();
        filteredResources.forEach((r) => {
            const slug = getCourseSlug(r);
            const label = r.courseShortName || r.courseName || 'General';
            if (!map.has(slug)) {
                map.set(slug, { slug, label, count: 0 });
            }
            map.get(slug).count += 1;
        });
        return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
    }, [filteredResources]);

    const selectedCourseObj = useMemo(
        () => (courseSlug ? courses.find((c) => c.slug === courseSlug) || null : null),
        [courses, courseSlug]
    );

    const academicYears = useMemo(() => {
        if (!courseSlug) return [];
        const map = new Map();
        resources
            .filter((r) => getCourseSlug(r) === courseSlug)
            .forEach((r) => {
                const slug = getYearSlug(r);
                const label = r.academicYear?.trim() || 'Unspecified Year';
                if (!map.has(slug)) {
                    map.set(slug, { slug, label, count: 0 });
                }
                map.get(slug).count += 1;
            });
        return Array.from(map.values()).sort((a, b) => b.label.localeCompare(a.label));
    }, [resources, courseSlug]);

    const selectedYearObj = useMemo(
        () => (yearSlug ? academicYears.find((y) => y.slug === yearSlug) || null : null),
        [academicYears, yearSlug]
    );

    const subjects = useMemo(() => {
        if (!courseSlug || !yearSlug) return [];
        const map = new Map();
        resources
            .filter((r) => getCourseSlug(r) === courseSlug && getYearSlug(r) === yearSlug)
            .forEach((r) => {
                const slug = getSubjectSlug(r);
                const label = (r.subjectName || 'General').trim();
                if (!map.has(slug)) {
                    map.set(slug, { slug, label, count: 0 });
                }
                map.get(slug).count += 1;
            });
        return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
    }, [resources, courseSlug, yearSlug]);

    const selectedSubjectObj = useMemo(
        () => (subjectSlug ? subjects.find((s) => s.slug === subjectSlug) || null : null),
        [subjects, subjectSlug]
    );

    useEffect(() => {
        if (!loading && courseSlug && !yearSlug && !subjectSlug && !selectedCourseObj) {
            let active = true;
            api.get(`/resources/${encodeURIComponent(courseSlug)}`)
                .then(({ data }) => {
                    if (active && data?.publicId) {
                        navigate(resourcePath(data), { replace: true });
                    }
                })
                .catch(() => {});
            return () => {
                active = false;
            };
        }
    }, [loading, courseSlug, yearSlug, subjectSlug, selectedCourseObj, navigate]);

    const subjectResources = useMemo(() => {
        if (!courseSlug || !yearSlug || !subjectSlug) return [];
        return resources.filter(
            (r) =>
                getCourseSlug(r) === courseSlug &&
                getYearSlug(r) === yearSlug &&
                getSubjectSlug(r) === subjectSlug
        );
    }, [resources, courseSlug, yearSlug, subjectSlug]);

    const groupedByType = useMemo(() => {
        return subjectResources.reduce((acc, doc) => {
            const key = CATEGORY_LABELS[doc.type] || 'Other Study Materials';
            if (!acc[key]) acc[key] = [];
            acc[key].push(doc);
            return acc;
        }, {});
    }, [subjectResources]);

    const selectedCourseLabel = selectedCourseObj?.label || courseSlug;
    const selectedYearLabel = selectedYearObj?.label || yearSlug;
    const selectedSubjectLabel = selectedSubjectObj?.label || subjectSlug;

    const resetToLevel = (level) => {
        if (level === 0) {
            navigate(resourceFolderPath());
        } else if (level === 1) {
            navigate(resourceFolderPath({ courseSlug }));
        } else if (level === 2) {
            navigate(resourceFolderPath({ courseSlug, yearSlug }));
        }
    };

    return (
        <div className="space-y-4">
            <NewItemsPill
                items={bufferedResources}
                singular="new resource"
                plural="new resources"
                onApply={applyBufferedResources}
            />
            <nav aria-label="Breadcrumb" className="flex items-center flex-nowrap min-w-0 overflow-hidden gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <button
                    type="button"
                    onClick={() => resetToLevel(0)}
                    className={`shrink-0 hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                        !courseSlug ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                    }`}
                >
                    Courses
                </button>
                {courseSlug && (
                    <>
                        <span className="shrink-0">/</span>
                        <button
                            type="button"
                            onClick={() => resetToLevel(1)}
                            title={selectedCourseLabel}
                            aria-label={selectedCourseLabel}
                            className={`min-w-0 whitespace-nowrap hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                                !yearSlug ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                            }`}
                        >
                            {truncateMiddle(selectedCourseLabel, 16)}
                        </button>
                    </>
                )}
                {yearSlug && (
                    <>
                        <span className="shrink-0">/</span>
                        <button
                            type="button"
                            onClick={() => resetToLevel(2)}
                            title={selectedYearLabel}
                            aria-label={selectedYearLabel}
                            className={`shrink-0 whitespace-nowrap hover:text-indigo-600 dark:hover:text-indigo-400 transition ${
                                !subjectSlug ? 'font-semibold text-slate-900 dark:text-slate-100' : ''
                            }`}
                        >
                            {truncateMiddle(selectedYearLabel, 12)}
                        </button>
                    </>
                )}
                {subjectSlug && (
                    <>
                        <span className="shrink-0">/</span>
                        <span
                            title={selectedSubjectLabel}
                            aria-label={selectedSubjectLabel}
                            className="min-w-0 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100"
                        >
                            {truncateMiddle(selectedSubjectLabel, 18)}
                        </span>
                    </>
                )}
            </nav>

            {loading ? (
                <ResourcesSkeleton count={5} />
            ) : resources.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                    No academic resources found.
                </p>
            ) : !courseSlug ? (
                <div className="space-y-1">
                    {courses.map((courseItem) => (
                        <button
                            key={courseItem.slug}
                            type="button"
                            onClick={() => navigate(resourceFolderPath({ courseSlug: courseItem.slug }))}
                            className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <FolderLinearIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {courseItem.label}
                                </span>
                            </div>
                            <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0">
                                ›
                            </span>
                        </button>
                    ))}
                </div>
            ) : !yearSlug ? (
                academicYears.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                        No academic resources found for this course.
                    </p>
                ) : (
                    <div className="space-y-1">
                        {academicYears.map((yr) => (
                            <button
                                key={yr.slug}
                                type="button"
                                onClick={() => navigate(resourceFolderPath({ courseSlug, yearSlug: yr.slug }))}
                                className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <FolderLinearIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                        {yr.label}
                                    </span>
                                </div>
                                <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0">
                                    ›
                                </span>
                            </button>
                        ))}
                    </div>
                )
            ) : !subjectSlug ? (
                subjects.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                        No subjects found for this year.
                    </p>
                ) : (
                    <div className="space-y-1">
                        {subjects.map((subj) => (
                            <button
                                key={subj.slug}
                                type="button"
                                onClick={() =>
                                    navigate(resourceFolderPath({ courseSlug, yearSlug, subjectSlug: subj.slug }))
                                }
                                className="w-full flex items-center justify-between py-3.5 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition text-left group"
                            >
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {subj.label}
                                </span>
                                <span className="text-xs text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                                    ›
                                </span>
                            </button>
                        ))}
                    </div>
                )
            ) : subjectResources.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-12">
                    No academic resources found in this folder.
                </p>
            ) : (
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
