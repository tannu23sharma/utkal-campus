import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { formatRelativeTime } from '../utils/formatTime';
import { AnnouncementsSkeleton } from './Skeletons';

const FILTERS = [
    { key: 'ALL', label: 'All' },
    { key: 'PINNED', label: 'Pinned' },
    { key: 'EXAM', label: 'Exams' },
    { key: 'DEPARTMENT', label: 'Department' },
    { key: 'EVENT', label: 'Events' },
];

function classifyNotice(post) {
    const text = `${post.title || ''} ${post.content || ''}`.toLowerCase();
    let category = 'General';
    if (/\b(exam|internal|mid-sem|semester|timetable|schedule|result)\b/.test(text)) {
        category = 'Exam';
    } else if (/\b(holiday|closed|vacation|festival)\b/.test(text)) {
        category = 'Holiday';
    } else if (/\b(meetup|workshop|hackathon|seminar|event|fest)\b/.test(text)) {
        category = 'Event';
    } else if (post.visibility === 'DEPARTMENT') {
        category = 'Department';
    }

    const isPinned =
        Boolean(post.isPinned) ||
        /\b(urgent|deadline|exam|timetable|mandatory)\b/.test(text);

    const scope =
        post.visibility === 'DEPARTMENT' && post.department
            ? post.department
            : 'University-wide';

    const issuedBy =
        post.issuedBy ||
        (category === 'Exam'
            ? 'Examination Cell'
            : post.visibility === 'DEPARTMENT' && post.department
              ? `${post.department} Office`
              : 'Campus Administration');

    const issuedAt = post.issuedAt || post.createdAt;
    const postedBy = post.authorName || 'Campus Student';

    return { category, isPinned, scope, issuedBy, issuedAt, postedBy };
}

export default function AnnouncementsPage() {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeFilter, setActiveFilter] = useState('ALL');
    const [selectedNotice, setSelectedNotice] = useState(null);

    const fetchAnnouncements = async () => {
        setLoading(true);
        setError('');
        try {
            const { data } = await api.get('/posts', {
                params: { visibility: 'GLOBAL', category: 'ANNOUNCEMENT' },
            });
            setPosts(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load announcements.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnnouncements();
    }, []);

    useEffect(() => {
        if (!selectedNotice) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setSelectedNotice(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedNotice]);

    const notices = useMemo(() => {
        const enriched = posts.map((post) => ({
            ...post,
            meta: classifyNotice(post),
        }));

        const filtered = enriched.filter((n) => {
            if (activeFilter === 'PINNED') return n.meta.isPinned;
            if (activeFilter === 'EXAM') return n.meta.category === 'Exam';
            if (activeFilter === 'DEPARTMENT') return n.visibility === 'DEPARTMENT';
            if (activeFilter === 'EVENT') return n.meta.category === 'Event';
            return true;
        });

        return filtered.sort((a, b) => Number(b.meta.isPinned) - Number(a.meta.isPinned));
    }, [posts, activeFilter]);

    return (
        <div className="space-y-4">
            {/* Compact inline filter bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {FILTERS.map((f) => (
                    <button
                        key={f.key}
                        type="button"
                        onClick={() => setActiveFilter(f.key)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                            activeFilter === f.key
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            {loading ? (
                <AnnouncementsSkeleton count={4} />
            ) : error ? (
                <div className="py-12 text-center space-y-2">
                    <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
                    <button
                        type="button"
                        onClick={fetchAnnouncements}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                        Retry
                    </button>
                </div>
            ) : notices.length === 0 ? (
                <div className="text-center py-12 text-slate-500 dark:text-slate-400 text-sm">
                    No announcements yet.
                </div>
            ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {notices.map((notice) => {
                        const { category, isPinned, scope, issuedBy, issuedAt, postedBy } = notice.meta;
                        return (
                            <article
                                key={notice.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => setSelectedNotice(notice)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') setSelectedNotice(notice);
                                }}
                                className={`py-4 px-2 space-y-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/50 transition ${
                                    isPinned
                                        ? 'border-l-2 border-indigo-600 dark:border-indigo-400 pl-3'
                                        : ''
                                }`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    <div className="flex items-center gap-2">
                                        {isPinned && (
                                            <span
                                                title="Pinned notice"
                                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-semibold uppercase tracking-wider text-[10px]"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3">
                                                    <path d="M16 3a1 1 0 0 1 .707.293l4 4a1 1 0 0 1-.707 1.707h-1.586l-3.707 3.707 1.293 1.293a1 1 0 0 1-1.414 1.414L12 13.414l-4.293 4.293a1 1 0 0 1-1.414-1.414L10.586 12 8.293 9.707a1 1 0 0 1 1.414-1.414L11 9.586l3.707-3.707V4a1 1 0 0 1 1-1Z" />
                                                </svg>
                                                Pinned
                                            </span>
                                        )}
                                        <span className="uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-semibold">
                                            {category}
                                        </span>
                                        <span>·</span>
                                        <span>{scope}</span>
                                    </div>
                                    <time>{formatRelativeTime(issuedAt)}</time>
                                </div>

                                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                    {notice.title}
                                </h3>

                                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                                    {notice.content}
                                </p>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                                    <span>Issued by {issuedBy}</span>
                                    <span>Posted by {postedBy}</span>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* Notice Detail Sheet */}
            {selectedNotice && (
                <div
                    className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setSelectedNotice(null);
                    }}
                    role="dialog"
                    aria-modal="true"
                >
                    <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 max-h-[85vh] overflow-y-auto">
                        <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                    <span>{selectedNotice.meta.category}</span>
                                    <span className="text-slate-400">·</span>
                                    <span className="text-slate-500 dark:text-slate-400">
                                        {selectedNotice.meta.scope}
                                    </span>
                                </div>
                                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                                    {selectedNotice.title}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedNotice(null)}
                                aria-label="Close notice"
                                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pb-2 border-b border-slate-200 dark:border-slate-800">
                            <div className="space-y-0.5">
                                <p>Issued by <span className="font-medium text-slate-700 dark:text-slate-300">{selectedNotice.meta.issuedBy}</span></p>
                                <p>Posted by <span className="font-medium text-slate-700 dark:text-slate-300">{selectedNotice.meta.postedBy}</span></p>
                            </div>
                            <time>{formatRelativeTime(selectedNotice.meta.issuedAt)}</time>
                        </div>

                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                            {selectedNotice.content}
                        </p>

                        {selectedNotice.imageUrl && (
                            <a
                                href={selectedNotice.imageUrl.replace(/^https?:\/\/localhost:8080/, '')}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                                View / Download Attachment ↗
                            </a>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
