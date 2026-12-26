import { useEffect, useMemo, useState } from 'react';
import { CloseCircleLinearIcon } from '@solar-icons/react';
import api from '../api/axios';

const coursesCache = new Map();

function loadCourses(departmentId) {
    const cacheKey = departmentId || 'ALL';
    if (!coursesCache.has(cacheKey)) {
        const req = api
            .get('/courses', departmentId ? { params: { departmentId } } : undefined)
            .then((res) => (Array.isArray(res.data) ? res.data : []))
            .catch(() => {
                coursesCache.delete(cacheKey);
                return [];
            });
        coursesCache.set(cacheKey, req);
    }
    return coursesCache.get(cacheKey);
}

export default function CourseSelect({
    departmentId = null,
    value,
    onChange,
    label = '',
    id = 'course-select',
    className = '',
}) {
    const [courses, setCourses] = useState([]);
    const [query, setQuery] = useState(value || '');
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [invalid, setInvalid] = useState(false);

    useEffect(() => {
        let active = true;
        loadCourses(departmentId).then((loaded) => {
            if (active) setCourses(loaded);
        });
        return () => {
            active = false;
        };
    }, [departmentId]);

    useEffect(() => {
        setQuery(value || '');
        setInvalid(false);
    }, [value]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        const prefix = [];
        const contains = [];
        for (const c of courses) {
            const lowerName = c.name.toLowerCase();
            if (lowerName.startsWith(q)) {
                prefix.push(c);
            } else if (
                lowerName.includes(q) ||
                (c.departmentName && c.departmentName.toLowerCase().includes(q))
            ) {
                contains.push(c);
            }
        }
        return [...prefix, ...contains].slice(0, 3);
    }, [courses, query]);

    const selectCourse = (course) => {
        setQuery(course.name);
        setOpen(false);
        setInvalid(false);
        onChange({ target: { value: course.name, courseId: course.id } });
    };

    const handleKeyDown = (e) => {
        if (!open || filtered.length === 0) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => (i + 1) % filtered.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            selectCourse(filtered[activeIndex]);
        } else if (e.key === 'Escape') {
            setOpen(false);
        }
    };

    return (
        <div className="relative w-full min-w-0">
            <div className="relative flex items-center">
                <input
                    id={id}
                    type="text"
                    value={query}
                    placeholder=" "
                    onFocus={() => {
                        if (query.trim()) setOpen(true);
                    }}
                    onChange={(e) => {
                        const val = e.target.value;
                        setQuery(val);
                        setOpen(Boolean(val.trim()));
                        setActiveIndex(0);
                        setInvalid(false);
                        const match = courses.find(
                            (c) => c.name.toLowerCase() === val.trim().toLowerCase()
                        );
                        if (match) {
                            onChange({ target: { value: match.name, courseId: match.id } });
                        } else {
                            onChange({ target: { value: '', courseId: null } });
                        }
                    }}
                    onBlur={() => {
                        setTimeout(() => {
                            setOpen(false);
                            const trimmed = query.trim().toLowerCase();
                            if (trimmed && !courses.some((c) => c.name.toLowerCase() === trimmed)) {
                                setInvalid(true);
                            }
                        }, 150);
                    }}
                    onKeyDown={handleKeyDown}
                    className={`peer ${className} pr-8`}
                />
                {label && (
                    <label
                        htmlFor={id}
                        className="pointer-events-none absolute left-3.5 top-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 transition-all peer-placeholder-shown:top-3.5 peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal peer-placeholder-shown:text-slate-400 peer-focus:top-1.5 peer-focus:text-[11px] peer-focus:font-medium peer-focus:text-indigo-600 dark:peer-focus:text-indigo-400"
                    >
                        {label}
                    </label>
                )}
                {query && (
                    <button
                        type="button"
                        onClick={() => {
                            setQuery('');
                            setOpen(false);
                            setInvalid(false);
                            onChange({ target: { value: '', courseId: null } });
                        }}
                        aria-label="Clear course"
                        className="absolute right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
                    >
                        <CloseCircleLinearIcon className="w-4 h-4" />
                    </button>
                )}
            </div>

            {open && query.trim() && filtered.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-30 overflow-hidden">
                    {filtered.map((course, idx) => (
                        <button
                            key={course.id}
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                selectCourse(course);
                            }}
                            className={`w-full text-left px-3.5 py-2 text-sm flex items-center justify-between gap-2 transition ${
                                idx === activeIndex
                                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            <span className="min-w-0">
                                <span className="block break-words">{course.name}</span>
                                {course.departmentName && (
                                    <span className="block text-[11px] text-slate-400 dark:text-slate-500 truncate">
                                        {course.departmentName}
                                    </span>
                                )}
                            </span>
                            <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                                {course.programmeType}
                            </span>
                        </button>
                    ))}
                </div>
            )}

            {invalid && !open && (
                <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                    Select an official Utkal University course from the list.
                </p>
            )}
        </div>
    );
}
