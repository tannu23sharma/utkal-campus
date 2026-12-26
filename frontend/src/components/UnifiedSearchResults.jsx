import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { formatRelativeTime } from '../utils/formatTime';
import { plainText } from '../utils/plainText.js';

export default function UnifiedSearchResults({ query }) {
    const [posts, setPosts] = useState([]);
    const [resources, setResources] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        Promise.all([
            Promise.all(['GLOBAL', 'DEPARTMENT'].map((visibility) =>
                api.get('/posts', { params: { visibility, search: (query || '').trim() } })
            ))
                .then(([a, b]) => ({ data: [...a.data, ...b.data] }))
                .catch(() => ({ data: [] })),
            api.get('/resources').catch(() => ({ data: [] })),
        ]).then(([postsRes, resRes]) => {
            if (cancelled) return;
            const pList = Array.isArray(postsRes.data)
                ? postsRes.data
                : postsRes.data?.content || [];
            const rList = Array.isArray(resRes.data)
                ? resRes.data
                : resRes.data?.content || [];
            setPosts(pList);
            setResources(rList);
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [query]);

    const results = useMemo(() => {
        const q = (query || '').trim().toLowerCase();
        if (!q) return [];

        const items = [];

        posts.forEach((p) => {
            const title = (p.title || '').toLowerCase();
            const content = (p.content || '').toLowerCase();
            const author = (p.authorName || '').toLowerCase();
            if (!title.includes(q) && !content.includes(q) && !author.includes(q)) {
                return;
            }
            const isAnnouncement = p.category === 'ANNOUNCEMENT';
            const isLostFound = p.category === 'LOST_AND_FOUND';
            const score = title.includes(q) ? 2 : 1;
            items.push({
                key: `${isAnnouncement ? 'ann' : isLostFound ? 'lf' : 'post'}-${p.id}`,
                type: isAnnouncement ? 'Announcement' : isLostFound ? 'Lost & Found' : 'Post',
                title: plainText(p.title || p.content),
                subtitle: isAnnouncement ? null : p.authorName,
                snippet: p.title ? plainText(p.content) : null,
                createdAt: p.createdAt,
                isPinned: Boolean(p.isPinned),
                to: isAnnouncement ? `/announcements/${p.id}` : `/posts/${p.id}`,
                state: isAnnouncement ? { notice: p } : { post: p },
                score,
            });
        });

        resources.forEach((r) => {
            const title = (r.title || '').toLowerCase();
            const subject = (r.subjectName || '').toLowerCase();
            const dept = (r.department || '').toLowerCase();
            const year = (r.academicYear || '').toLowerCase();
            if (
                !title.includes(q) &&
                !subject.includes(q) &&
                !dept.includes(q) &&
                !year.includes(q)
            ) {
                return;
            }
            const deptName = r.department || 'General';
            const yearName = r.academicYear?.trim() || 'Unspecified Year';
            const subjName = (r.subjectName || 'General').trim();
            const score = subject.includes(q) || title.includes(q) ? 2 : 1;
            items.push({
                key: `res-${r.id}`,
                type: 'Resource',
                title: r.title || subjName,
                subtitle: `${deptName} · ${yearName}`,
                snippet: r.title && subjName !== r.title ? subjName : null,
                createdAt: r.createdAt,
                isPinned: false,
                to: `/resources/${encodeURIComponent(deptName)}/${encodeURIComponent(
                    yearName
                )}/${encodeURIComponent(subjName)}`,
                state: null,
                score,
            });
        });

        return items.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });
    }, [posts, resources, query]);

    if (loading) {
        return (
            <div className="space-y-3 py-2">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="py-3 space-y-2 animate-pulse">
                        <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                ))}
            </div>
        );
    }

    if (results.length === 0) {
        return (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No results for &ldquo;{query}&rdquo;
            </p>
        );
    }

    return (
        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
            {results.map((item) => (
                <Link
                    key={item.key}
                    to={item.to}
                    state={item.state}
                    className="block py-3.5 px-2 space-y-1 hover:bg-slate-100/60 dark:hover:bg-slate-900/50 transition rounded-lg"
                >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-2">
                            <span className="font-medium uppercase tracking-wider">
                                {item.type}
                            </span>
                            {item.isPinned && (
                                <>
                                    <span>·</span>
                                    <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                        Pinned
                                    </span>
                                </>
                            )}
                        </div>
                        {item.createdAt && <time>{formatRelativeTime(item.createdAt)}</time>}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                    </div>
                    {item.snippet && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                            {item.snippet}
                        </p>
                    )}
                    {item.subtitle && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {item.subtitle}
                        </div>
                    )}
                </Link>
            ))}
        </div>
    );
}
