import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from "@/lib/navigation";
import api from "@/lib/apiClient";
import type { NoticeMeta, PostItem } from '@/types/campus';
import { formatRelativeTime } from '../utils/formatTime';
import { AnnouncementsSkeleton } from './Skeletons';
import ActionBar from './ActionBar';
import UrlPreviewCard from './UrlPreviewCard';
import { renderSafeMarkdown } from '../utils/renderSafeMarkdown';
import { extractUrlsAndTrim } from '../utils/extractFirstUrl';
import { ANNOUNCEMENT_TAGS, classifyNotice } from '../utils/classifyNotice';
import { readStorageJson } from '../utils/storage';
import NewItemsPill from './NewItemsPill';
import { getFeedCache, setFeedCache } from '../utils/feedCache';
import { getApiErrorMessage } from '../utils/errorCatalog';

type EnrichedNotice = PostItem & { meta: NoticeMeta };

interface AnnouncementsPageProps {
    searchQuery?: string;
}

export default function AnnouncementsPage({ searchQuery = '' }: AnnouncementsPageProps) {
    const [activeTag, setActiveTag] = useState('ALL');
    const cacheKey = `announcements:${activeTag}`;
    const initialCached = getFeedCache(cacheKey) as { items?: PostItem[] } | null;

    const [posts, setPosts] = useState<PostItem[]>(() => initialCached?.items || []);
    const [bufferedNotices, setBufferedNotices] = useState<PostItem[]>([]);
    const [loading, setLoading] = useState(() => !initialCached?.items);
    const [error, setError] = useState('');
    const postsRef = useRef<PostItem[]>(posts);
    postsRef.current = posts;

    const [selectedNotice, setSelectedNotice] = useState<EnrichedNotice | null>(null);
    const navigate = useNavigate();
    const [bookmarkedIds, setBookmarkedIds] = useState<number[]>(() =>
        readStorageJson<number[]>('bookmarkedPosts', [])
    );
    const [visibleCount, setVisibleCount] = useState(20);
    const sentinelRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        setVisibleCount(20);
    }, [searchQuery]);

    useEffect(() => {
        const el = sentinelRef.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setVisibleCount((c) => c + 20);
                }
            },
            { rootMargin: '600px 0px' }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [posts.length, searchQuery]);

    const handleToggleLike = async (notice: PostItem) => {
        const nextLiked = !notice.likedByCurrentUser;
        const nextCount = Math.max(0, (notice.likeCount || 0) + (nextLiked ? 1 : -1));
        setPosts((prev) =>
            prev.map((p) =>
                p.id === notice.id ? { ...p, likedByCurrentUser: nextLiked, likeCount: nextCount } : p
            )
        );
        try {
            const { data } = await api.post<{ liked: boolean; likeCount: number }>(`/posts/${notice.id}/like`);
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === notice.id
                        ? { ...p, likedByCurrentUser: data.liked, likeCount: data.likeCount }
                        : p
                )
            );
        } catch {
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === notice.id
                        ? {
                              ...p,
                              likedByCurrentUser: notice.likedByCurrentUser,
                              likeCount: notice.likeCount,
                          }
                        : p
                )
            );
        }
    };

    const handleToggleBookmark = (id: number) => {
        setBookmarkedIds((prev) => {
            const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
            localStorage.setItem('bookmarkedPosts', JSON.stringify(next));
            return next;
        });
    };

    const fetchAnnouncements = useCallback(async (tagFilter = activeTag, { background = false } = {}) => {
        const key = `announcements:${tagFilter}`;
        const cached = getFeedCache(key) as { items?: PostItem[] } | null;
        if (!background && !cached?.items) {
            setLoading(true);
        }
        if (!cached?.items) {
            setError('');
        }
        try {
            const params: Record<string, string> = { visibility: 'GLOBAL', category: 'ANNOUNCEMENT' };
            if (tagFilter && tagFilter !== 'ALL') {
                params.tag = tagFilter;
            }
            const { data } = await api.get<PostItem[]>('/posts', { params });
            const list = Array.isArray(data) ? data : [];
            const current = postsRef.current;

            if (background && current.length > 0 && tagFilter === activeTag) {
                const existingIds = new Set(current.map((p) => p.id));
                const newer = list.filter((p) => !existingIds.has(p.id));
                if (newer.length > 0) {
                    setBufferedNotices((prev) => {
                        const prevIds = new Set(prev.map((p) => p.id));
                        return [...newer.filter((p) => !prevIds.has(p.id)), ...prev];
                    });
                }
            } else if (tagFilter === activeTag) {
                setPosts(list);
                setFeedCache(key, { items: list });
                setBufferedNotices([]);
            }
        } catch (err: unknown) {
            if (postsRef.current.length === 0) {
                setError(getApiErrorMessage(err, 'Failed to load announcements.'));
            }
        } finally {
            setLoading(false);
        }
    }, [activeTag]);

    useEffect(() => {
        const cached = getFeedCache(cacheKey) as { items?: PostItem[] } | null;
        if (cached?.items) {
            setPosts(cached.items);
            setLoading(false);
            setError('');
            setBufferedNotices([]);
            fetchAnnouncements(activeTag, { background: true });
        } else {
            setPosts([]);
            setBufferedNotices([]);
            fetchAnnouncements(activeTag, { background: false });
        }
    }, [activeTag, cacheKey, fetchAnnouncements]);

    useEffect(() => {
        const timer = setInterval(() => {
            if (document.visibilityState === 'visible') {
                fetchAnnouncements(activeTag, { background: true });
            }
        }, 20000);
        return () => clearInterval(timer);
    }, [activeTag, fetchAnnouncements]);

    const applyBufferedNotices = () => {
        if (bufferedNotices.length === 0) return;
        const existingIds = new Set(posts.map((p) => p.id));
        const merged = [...bufferedNotices.filter((p) => !existingIds.has(p.id)), ...posts];
        setPosts(merged);
        setFeedCache(cacheKey, { items: merged });
        setBufferedNotices([]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    useEffect(() => {
        if (!selectedNotice) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setSelectedNotice(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedNotice]);

    const notices = useMemo<EnrichedNotice[]>(() => {
        const enriched = posts.map((post) => ({
            ...post,
            meta: classifyNotice(post),
        }));

        const q = searchQuery.trim().toLowerCase();
        const filtered = q
            ? enriched.filter(
                  (n) =>
                      (n.title || '').toLowerCase().includes(q) ||
                      (n.content || '').toLowerCase().includes(q) ||
                      (n.meta?.category || '').toLowerCase().includes(q)
              )
            : enriched;
        return filtered.sort((a, b) => Number(b.meta.isPinned) - Number(a.meta.isPinned));
    }, [posts, searchQuery]);

    return (
        <div className="space-y-2">
            <NewItemsPill
                items={bufferedNotices}
                singular="new announcement"
                plural="new announcements"
                onApply={applyBufferedNotices}
            />
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {[{ id: 'ALL', label: 'All' }, ...ANNOUNCEMENT_TAGS].map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTag(t.id)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 transition ${
                            activeTag === t.id
                                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                                : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {loading ? (
                <AnnouncementsSkeleton count={4} />
            ) : error ? (
                <div className="py-12 text-center space-y-2">
                    <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
                    <button
                        type="button"
                        onClick={() => fetchAnnouncements()}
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
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    {notices.slice(0, visibleCount).map((notice) => {
                        const { category, isPinned, scope, issuedAt } = notice.meta;
                        return (
                            <div
                                key={notice.id}
                                onClick={() => navigate(`/announcements/${notice.id}`, { state: { notice } })}
                                className="block py-2.5 px-2 sm:px-3 space-y-1 hover:bg-slate-100/60 dark:hover:bg-slate-900/50 transition cursor-pointer"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    <div className="flex items-center gap-2">
                                        <span className="uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
                                            {category}
                                        </span>
                                        <span>·</span>
                                        <span>{scope}</span>
                                        {isPinned && (
                                            <>
                                                <span>·</span>
                                                <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                                    Pinned
                                                </span>
                                            </>
                                        )}
                                    </div>
                                    <time>{formatRelativeTime(issuedAt)}</time>
                                </div>

                                <h3 className="text-base font-semibold tracking-[-0.011em] text-slate-900 dark:text-slate-100 leading-snug">
                                    {notice.title}
                                </h3>

                                {notice.meta.issuedBy && (
                                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                        Issued by{' '}
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                                            {notice.meta.issuedBy}
                                        </span>
                                    </p>
                                )}

                                {(() => {
                                    const { displayText, previewUrl } = extractUrlsAndTrim(notice.content);
                                    return (
                                        <>
                                            {displayText && renderSafeMarkdown(
                                                displayText,
                                                'text-slate-600 dark:text-slate-300 line-clamp-2'
                                            )}
                                            <UrlPreviewCard text={notice.content} url={previewUrl} />
                                        </>
                                    );
                                })()}

                                <ActionBar
                                    liked={Boolean(notice.likedByCurrentUser)}
                                    likeCount={notice.likeCount || 0}
                                    commentCount={notice.commentCount || 0}
                                    bookmarked={bookmarkedIds.includes(notice.id)}
                                    bookmarkCount={(notice.bookmarkCount || 0) + (bookmarkedIds.includes(notice.id) ? 1 : 0)}
                                    shareTitle={notice.title}
                                    shareText={notice.content}
                                    shareUrl={`${window.location.origin}/announcements/${notice.publicId || notice.id}`}
                                    onToggleLike={() => handleToggleLike(notice)}
                                    onComment={() => navigate(`/posts/${notice.id}/reply`, { state: { post: notice } })}
                                    onToggleBookmark={() => handleToggleBookmark(notice.id)}
                                />
                            </div>
                        );
                    })}
                    <div ref={sentinelRef} className="h-4" aria-hidden="true" />
                </div>
            )}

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
                                <p>
                                    Posted by{' '}
                                    {selectedNotice.authorId ? (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                setSelectedNotice(null);
                                                navigate(`/profile/${selectedNotice.authorId}`);
                                            }}
                                            className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                        >
                                            {selectedNotice.meta.postedBy}
                                        </button>
                                    ) : (
                                        <span className="font-medium text-slate-700 dark:text-slate-300">{selectedNotice.meta.postedBy}</span>
                                    )}
                                </p>
                            </div>
                            <time>{formatRelativeTime(selectedNotice.meta.issuedAt)}</time>
                        </div>

                        {renderSafeMarkdown(
                            selectedNotice.content,
                            'text-slate-700 dark:text-slate-300'
                        )}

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
