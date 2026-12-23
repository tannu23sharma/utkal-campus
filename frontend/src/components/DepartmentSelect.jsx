import { useEffect, useMemo, useState } from 'react';
import { CloseCircleLinearIcon } from '@solar-icons/react';
import { UTKAL_DEPARTMENTS } from '../constants/departments';

const ALL_DEPARTMENTS = UTKAL_DEPARTMENTS.flatMap((g) => g.departments);

export default function DepartmentSelect({
    value,
    onChange,
    includeAllOption = false,
    className = '',
}) {
    const [query, setQuery] = useState(value || '');
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [invalid, setInvalid] = useState(false);

    useEffect(() => {
        setQuery(value || '');
        setInvalid(false);
    }, [value]);

    const suggestions = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        const prefix = [];
        const contains = [];
        for (const dept of ALL_DEPARTMENTS) {
            const lower = dept.toLowerCase();
            if (lower.startsWith(q)) prefix.push(dept);
            else if (lower.includes(q)) contains.push(dept);
        }
        return [...prefix, ...contains].slice(0, 3);
    }, [query]);

    const selectDept = (dept) => {
        setQuery(dept);
        setOpen(false);
        setInvalid(false);
        onChange({ target: { value: dept } });
    };

    const handleKeyDown = (e) => {
        if (!open || suggestions.length === 0) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => (i + 1) % suggestions.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            selectDept(suggestions[activeIndex]);
        } else if (e.key === 'Escape') {
            setOpen(false);
        }
    };

    return (
        <div className="relative w-full">
            <div className="relative flex items-center">
                <input
                    type="text"
                    value={query}
                    placeholder={includeAllOption ? 'All Departments (type to filter)...' : ' '}
                    onFocus={() => {
                        if (query.trim()) setOpen(true);
                    }}
                    onChange={(e) => {
                        const val = e.target.value;
                        setQuery(val);
                        setOpen(Boolean(val.trim()));
                        setActiveIndex(0);
                        setInvalid(false);
                        if (!val.trim() && includeAllOption) {
                            onChange({ target: { value: '' } });
                        }
                    }}
                    onBlur={() => {
                        setTimeout(() => {
                            setOpen(false);
                            const trimmed = query.trim();
                            if (trimmed && !ALL_DEPARTMENTS.includes(trimmed)) {
                                setInvalid(true);
                            }
                        }, 150);
                    }}
                    onKeyDown={handleKeyDown}
                    className={`${className} pr-8`}
                />
                {query && (
                    <button
                        type="button"
                        onClick={() => {
                            setQuery('');
                            setOpen(false);
                            setInvalid(false);
                            onChange({ target: { value: '' } });
                        }}
                        aria-label="Clear department"
                        className="absolute right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
                    >
                        <CloseCircleLinearIcon className="w-4 h-4" />
                    </button>
                )}
            </div>

            {open && query.trim() && (
                <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-30 overflow-hidden">
                    {suggestions.length === 0 ? (
                        <p className="px-3.5 py-2.5 text-xs text-slate-400">
                            No matching department
                        </p>
                    ) : (
                        suggestions.map((dept, idx) => (
                            <button
                                key={dept}
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    selectDept(dept);
                                }}
                                className={`w-full text-left px-3.5 py-2.5 text-sm transition ${
                                    idx === activeIndex
                                        ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                            >
                                {dept}
                            </button>
                        ))
                    )}
                </div>
            )}

            {invalid && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                    Please select a valid department from the suggestions.
                </p>
            )}
        </div>
    );
}
