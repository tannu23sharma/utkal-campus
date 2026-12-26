import { useEffect, useMemo, useState } from 'react';
import { CloseCircleLinearIcon } from '@solar-icons/react';
import api from '../api/axios';

let cachedGroupsPromise = null;

function loadDepartments() {
    if (!cachedGroupsPromise) {
        cachedGroupsPromise = api
            .get('/departments')
            .then((res) => (Array.isArray(res.data) ? res.data : []))
            .catch(() => {
                cachedGroupsPromise = null;
                return [];
            });
    }
    return cachedGroupsPromise;
}

export default function DepartmentSelect({
    value,
    onChange,
    includeAllOption = false,
    label = '',
    id = 'department-select',
    className = '',
}) {
    const [groups, setGroups] = useState([]);
    const [query, setQuery] = useState(value || '');
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [invalid, setInvalid] = useState(false);

    useEffect(() => {
        let active = true;
        loadDepartments().then((loaded) => {
            if (active) setGroups(loaded);
        });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        setQuery(value || '');
        setInvalid(false);
    }, [value]);

    const allDepartments = useMemo(
        () => groups.flatMap((g) => g.departments || []),
        [groups]
    );

    const filteredGroups = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return groups;
        return groups
            .map((g) => ({
                faculty: g.faculty,
                departments: (g.departments || []).filter((d) =>
                    d.name.toLowerCase().includes(q)
                ),
            }))
            .filter((g) => g.departments.length > 0);
    }, [groups, query]);

    const flatFiltered = useMemo(
        () => filteredGroups.flatMap((g) => g.departments),
        [filteredGroups]
    );

    const selectDept = (dept) => {
        setQuery(dept.name);
        setOpen(false);
        setInvalid(false);
        onChange({ target: { value: dept.name, departmentId: dept.id } });
    };

    const handleKeyDown = (e) => {
        if (!open || flatFiltered.length === 0) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => (i + 1) % flatFiltered.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => (i - 1 + flatFiltered.length) % flatFiltered.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            selectDept(flatFiltered[activeIndex]);
        } else if (e.key === 'Escape') {
            setOpen(false);
        }
    };

    let runningIndex = -1;

    return (
        <div className="relative w-full min-w-0">
            <div className="relative flex items-center">
                <input
                    id={id}
                    type="text"
                    value={query}
                    placeholder={includeAllOption ? 'All Departments (type to filter)...' : ' '}
                    onFocus={() => setOpen(true)}
                    onChange={(e) => {
                        const val = e.target.value;
                        setQuery(val);
                        setOpen(true);
                        setActiveIndex(0);
                        setInvalid(false);
                        const match = allDepartments.find(
                            (d) => d.name.toLowerCase() === val.trim().toLowerCase()
                        );
                        if (match) {
                            onChange({ target: { value: match.name, departmentId: match.id } });
                        } else {
                            onChange({ target: { value: '', departmentId: null } });
                        }
                    }}
                    onBlur={() => {
                        setTimeout(() => {
                            setOpen(false);
                            const trimmed = query.trim().toLowerCase();
                            if (trimmed && !allDepartments.some((d) => d.name.toLowerCase() === trimmed)) {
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
                            onChange({ target: { value: '', departmentId: null } });
                        }}
                        aria-label="Clear department"
                        className="absolute right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
                    >
                        <CloseCircleLinearIcon className="w-4 h-4" />
                    </button>
                )}
            </div>

            {open && (
                <div className="absolute left-0 right-0 mt-1 max-h-72 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-30">
                    {filteredGroups.length === 0 ? (
                        <p className="px-3.5 py-2.5 text-xs text-slate-400">
                            No matching department
                        </p>
                    ) : (
                        filteredGroups.map((group) => (
                            <div key={group.faculty}>
                                <div className="px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900/90 sticky top-0">
                                    {group.faculty}
                                </div>
                                {group.departments.map((dept) => {
                                    runningIndex += 1;
                                    const idx = runningIndex;
                                    return (
                                        <button
                                            key={dept.id}
                                            type="button"
                                            onMouseDown={(e) => {
                                                e.preventDefault();
                                                selectDept(dept);
                                            }}
                                            className={`w-full text-left px-3.5 py-2 text-sm transition break-words ${
                                                idx === activeIndex
                                                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                            }`}
                                        >
                                            {dept.name}
                                        </button>
                                    );
                                })}
                            </div>
                        ))
                    )}
                </div>
            )}

            {invalid && !open && (
                <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                    Select an official Utkal University department from the list.
                </p>
            )}
        </div>
    );
}
