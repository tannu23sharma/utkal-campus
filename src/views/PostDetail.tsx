import { useSmartBack } from '../utils/useSmartBack';
import type { FormEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from "@/lib/navigation";
import { useDismiss } from '../hooks/useDismiss';
import { AltArrowDownLinearIcon, AltArrowLeftLinearIcon, AltArrowUpLinearIcon, ArrowUpLinearIcon, BookmarkBoldIcon, BookmarkLinearIcon, ChatRoundDotsLinearIcon, HeartBoldIcon, HeartLinearIcon, MapPointLinearIcon, MenuDotsLinearIcon, ShareLinearIcon } from '@solar-icons/react';
import api from "@/lib/apiClient";
import type { CommentItem, PostItem } from '@/types/campus';
import { formatExactDateTime, formatRelativeTime } from '../utils/formatTime';
import { renderSafeMarkdown } from '../utils/renderSafeMarkdown';
import { extractUrlsAndTrim } from '../utils/extractFirstUrl';
import ConfirmModal from '../components/ConfirmModal';
import UrlPreviewCard from '../components/UrlPreviewCard';
import Avatar from '../components/Avatar';
import InlineAuthorRow from '../components/InlineAuthorRow';
import { classifyNotice } from '../utils/classifyNotice';
import { DEFAULT_OG, useOgMeta } from '../utils/ogMeta';
import { useToast } from '../context/ToastContext';
import { getItemSharePath, getItemShareUrl } from '../utils/shareUrl';
import { LOST_FOUND_META, parseLostFoundDetails } from '../utils/lostFound';
import { getApiErrorMessage } from '../utils/errorCatalog';
import { clearFeedCache } from '../utils/feedCache';
import PostPhotos from '../components/PostPhotos';

interface ReplyTarget {
    commentId: number;
    rootId: number;
    replyToName: string;
}

export default function PostDetail() {
    const { postId: paramPostId, id } = useParams();
    const postId = paramPostId || id;
    const navigate = useNavigate();
    const toast = useToast();
    const location = useLocation() as { pathname: string; hash?: string; state?: { post?: PostItem | null; notice?: PostItem | null } | null };
    const initialPost = location.state?.post || location.state?.notice || null;
    const [post, setPost] = useState<PostItem | null>(initialPost);
    useOgMeta(
        post && post.visibility === 'GLOBAL'
            ? {
                  title: post.title || 'Post',
                  description: `Shared by ${post.authorName || 'Utkal Student'} on Utkal Campus.`,
                  image: `/api/og/image/post/${encodeURIComponent(String(post.publicId || post.id))}.png`,
                  type: 'article',
                  tabTitle:
                      post.category === 'ANNOUNCEMENT'
                          ? 'Announcement'
                          : post.category === 'LOST_AND_FOUND'
                            ? 'Lost & Found'
                            : 'Post',
              }
            : DEFAULT_OG
    );
    const backFallback =
        location.pathname.startsWith('/announcements') || post?.category === 'ANNOUNCEMENT'
            ? '/announcements'
            : post?.category === 'LOST_AND_FOUND'
              ? '/lost-found'
              : post?.category === 'RESOURCE'
                ? '/resources'
                : '/posts';
    const goBack = useSmartBack(backFallback, { preferFallback: true });
    const [loadingPost, setLoadingPost] = useState(!initialPost);
    const [threadPosts, setThreadPosts] = useState<PostItem[]>([]);
    const [threadBookmarkedIds, setThreadBookmarkedIds] = useState<Set<number>>(() => new Set());
    const [comments, setComments] = useState<CommentItem[]>([]);

    const locationStateRef = useRef(location.state);
    locationStateRef.current = location.state;

    useEffect(() => {
        const nextPost = locationStateRef.current?.post || locationStateRef.current?.notice || null;
        setPost(nextPost);
        setLoadingPost(!nextPost);
        setLiked(Boolean(nextPost?.likedByMe ?? nextPost?.likedByCurrentUser));
        setLikeCount(nextPost?.likeCount ?? 0);
        setBookmarked(false);
        setReplyTarget(null);
        setReplyText('');
        setMenuOpen(false);
        setOpenCommentMenuId(null);
    }, [postId]);
    const [loadingComments, setLoadingComments] = useState(true);
    const [error, setError] = useState('');
    const [liked, setLiked] = useState(Boolean(initialPost?.likedByMe ?? initialPost?.likedByCurrentUser));
    const [likeCount, setLikeCount] = useState(initialPost?.likeCount ?? 0);
    const [bookmarked, setBookmarked] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const postMenuRef = useDismiss<HTMLDivElement>(menuOpen, () => setMenuOpen(false), { closeOnScroll: true });
    const [confirmResolveOpen, setConfirmResolveOpen] = useState(false);
    const [resolving, setResolving] = useState(false);
    const [confirmDeletePostOpen, setConfirmDeletePostOpen] = useState(false);
    const [deletingPost, setDeletingPost] = useState(false);
    const [isSuperAdmin] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        try {
            const raw = JSON.parse(localStorage.getItem('user') || '{}') as { role?: string };
            return raw.role === 'ADMIN';
        } catch {
            return false;
        }
    });
    const [openCommentMenuId, setOpenCommentMenuId] = useState<number | null>(null);
    const [pendingDeleteCommentId, setPendingDeleteCommentId] = useState<number | null>(null);
    const [deletingComment, setDeletingComment] = useState(false);
    const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
    const [replyText, setReplyText] = useState('');
    const [submittingReply, setSubmittingReply] = useState(false);
    const replyFormRef = useRef<HTMLFormElement | null>(null);

    useEffect(() => {
        if (!replyTarget) return;
        const onPointerDown = (e: PointerEvent) => {
            if (replyFormRef.current && !replyFormRef.current.contains(e.target as Node)) {
                setReplyTarget(null);
                setReplyText('');
            }
        };
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [replyTarget]);
    const [expandedTextIds, setExpandedTextIds] = useState<Set<number>>(() => new Set());
    const [expandedThreadIds, setExpandedThreadIds] = useState<Set<number>>(() => new Set());
    const [collapsedThreadIds, setCollapsedThreadIds] = useState<Set<number>>(() => new Set());

    const isLongText = (text?: string | null) =>
        Boolean(text && (text.length > 220 || text.split('\n').length > 4));

    const toggleTextExpand = (id: number) => {
        setExpandedTextIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const isThreadExpanded = (c: CommentItem) => {
        if (!c.replies || c.replies.length === 0) return false;
        if (expandedThreadIds.has(c.id)) return true;
        if (collapsedThreadIds.has(c.id)) return false;
        return c.replies.length <= 2;
    };

    const toggleThread = (c: CommentItem) => {
        const currentlyExpanded = isThreadExpanded(c);
        if (currentlyExpanded) {
            setExpandedThreadIds((prev) => {
                const next = new Set(prev);
                next.delete(c.id);
                return next;
            });
            setCollapsedThreadIds((prev) => new Set(prev).add(c.id));
        } else {
            setCollapsedThreadIds((prev) => {
                const next = new Set(prev);
                next.delete(c.id);
                return next;
            });
            setExpandedThreadIds((prev) => new Set(prev).add(c.id));
        }
    };

    const missingCommentToastRef = useRef<number | null>(null);

    useEffect(() => {
        const searchParams = new URLSearchParams(
            typeof window !== 'undefined' ? window.location.search : ''
        );
        const queryComment = searchParams.get('comment');
        const hashMatch = location.hash?.match(/^#comment-(\d+)$/);
        const rawTarget = hashMatch?.[1] || (queryComment && /^\d+$/.test(queryComment) ? queryComment : null);
        if (!rawTarget || loadingComments) return;
        const targetId = Number(rawTarget);
        let found = false;
        let parentToExpand: number | null = null;
        for (const c of comments) {
            if (c.id === targetId) {
                found = true;
                break;
            }
            if (c.replies?.some((r) => r.id === targetId)) {
                found = true;
                parentToExpand = c.id;
                break;
            }
        }
        if (!found) {
            if (post && missingCommentToastRef.current !== targetId) {
                missingCommentToastRef.current = targetId;
                toast.info('This comment is no longer available.');
            }
            return;
        }
        setExpandedTextIds((prev) => new Set(prev).add(targetId));
        if (parentToExpand !== null) {
            setExpandedThreadIds((prev) => new Set(prev).add(parentToExpand));
        }
        setTimeout(() => {
            const el = document.getElementById(`comment-${targetId}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.classList.add('bg-indigo-50/70', 'dark:bg-indigo-950/30', 'rounded-xl', 'transition-colors');
                setTimeout(() => {
                    el.classList.remove('bg-indigo-50/70', 'dark:bg-indigo-950/30', 'rounded-xl');
                }, 2200);
            }
        }, 120);
    }, [location.hash, comments, loadingComments, post, toast]);

    useEffect(() => {
        if (!openCommentMenuId) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpenCommentMenuId(null);
        };
        const onClickOutside = () => setOpenCommentMenuId(null);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('click', onClickOutside);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('click', onClickOutside);
        };
    }, [openCommentMenuId]);

    const fetchPost = useCallback(async () => {
        if (post) return;
        setLoadingPost(true);
        try {
            const { data } = await api.get<PostItem>(`/posts/${postId}`);
            if (data) {
                setPost(data);
                setLiked(Boolean(data.likedByMe ?? data.likedByCurrentUser));
                setLikeCount(data.likeCount ?? 0);
            }
        } catch {
        } finally {
            setLoadingPost(false);
        }
    }, [post, postId]);

    const fetchComments = useCallback(async () => {
        setLoadingComments(true);
        setError('');
        try {
            const { data } = await api.get<CommentItem[]>(`/posts/${postId}/comments`);
            setComments(Array.isArray(data) ? data : []);
        } catch {
            setError("Couldn't load comments.");
        } finally {
            setLoadingComments(false);
        }
    }, [postId]);

    useEffect(() => {
        fetchPost();
        fetchComments();
    }, [fetchPost, fetchComments]);

    const currentPostId = post?.id;
    const currentThreadId = post?.threadId;
    const currentThreadCount = post?.threadCount;

    useEffect(() => {
        if (!currentPostId || (!currentThreadId && !((currentThreadCount ?? 0) > 1))) {
            setThreadPosts([]);
            return;
        }
        let cancelled = false;
        api.get<PostItem[]>(`/posts/${currentPostId}/thread`)
            .then(({ data }) => {
                if (!cancelled && Array.isArray(data)) {
                    setThreadPosts(data);
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [currentPostId, currentThreadId, currentThreadCount]);

    const toggleThreadSegmentLike = async (seg: PostItem) => {
        const nextLiked = !seg.likedByCurrentUser;
        const nextCount = Math.max(0, (seg.likeCount || 0) + (nextLiked ? 1 : -1));
        setThreadPosts((prev) =>
            prev.map((p) =>
                p.id === seg.id ? { ...p, likedByCurrentUser: nextLiked, likeCount: nextCount } : p
            )
        );
        try {
            const { data } = await api.post<{ liked: boolean; likeCount: number }>(`/posts/${seg.id}/like`);
            setThreadPosts((prev) =>
                prev.map((p) =>
                    p.id === seg.id
                        ? { ...p, likedByCurrentUser: data.liked, likeCount: data.likeCount }
                        : p
                )
            );
        } catch {
            setThreadPosts((prev) =>
                prev.map((p) =>
                    p.id === seg.id
                        ? { ...p, likedByCurrentUser: seg.likedByCurrentUser, likeCount: seg.likeCount }
                        : p
                )
            );
        }
    };

    const toggleThreadSegmentBookmark = (segId: number) => {
        setThreadBookmarkedIds((prev) => {
            const next = new Set(prev);
            if (next.has(segId)) next.delete(segId);
            else next.add(segId);
            return next;
        });
    };

    const renderThreadSegment = (seg: PostItem, showConnector: boolean) => {
        const isSegBookmarked = threadBookmarkedIds.has(seg.id);
        return (
            <div
                key={seg.id}
                onClick={() => navigate(getItemSharePath(seg), { state: { post: seg } })}
                className="flex items-stretch gap-3 cursor-pointer"
            >
                <div className="flex flex-col items-center shrink-0">
                    <Avatar
                        src={seg.authorAvatarUrl}
                        name={seg.authorName}
                        sizeClass="w-10 h-10 text-sm font-semibold"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (seg.authorUsername) navigate(`/@${encodeURIComponent(seg.authorUsername)}`);
                            else if (seg.authorId) navigate(`/profile/${seg.authorId}`);
                        }}
                    />
                    {showConnector && (
                        <div className="w-[2px] flex-1 rounded-full bg-neutral-200 dark:bg-neutral-700/80 my-1 min-h-[16px]" />
                    )}
                </div>
                <div className={`min-w-0 flex-1 space-y-1.5 ${showConnector ? 'pb-3' : 'pb-1'}`}>
                    <InlineAuthorRow
                        name={seg.authorName}
                        username={seg.authorUsername}
                        authorId={seg.authorId}
                        timeText={seg.createdAt ? formatRelativeTime(seg.createdAt) : ''}
                        size="sm"
                    />
                    {renderSafeMarkdown(seg.content, 'text-slate-700 dark:text-slate-300')}
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="pt-0.5 flex items-center justify-between max-w-xs text-xs text-slate-500 dark:text-slate-400"
                    >
                        <button
                            type="button"
                            onClick={() => navigate(`/posts/${seg.id}/reply`, { state: { post: seg } })}
                            className="min-h-[32px] px-1 flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                        >
                            <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
                            <span>{seg.commentCount || 0}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => toggleThreadSegmentLike(seg)}
                            className={`min-h-[32px] px-1 flex items-center gap-1 transition ${
                                seg.likedByCurrentUser
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'hover:text-rose-600 dark:hover:text-rose-400'
                            }`}
                        >
                            {seg.likedByCurrentUser ? (
                                <HeartBoldIcon className="w-4 h-4" />
                            ) : (
                                <HeartLinearIcon className="w-4 h-4" />
                            )}
                            <span>{seg.likeCount || 0}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => toggleThreadSegmentBookmark(seg.id)}
                            aria-label="Bookmark segment"
                            className={`min-h-[32px] px-1 flex items-center gap-1 transition ${
                                isSegBookmarked
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'hover:text-indigo-600 dark:hover:text-indigo-400'
                            }`}
                        >
                            {isSegBookmarked ? (
                                <BookmarkBoldIcon className="w-4 h-4" />
                            ) : (
                                <BookmarkLinearIcon className="w-4 h-4" />
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={async () => {
                                const url = getItemShareUrl(seg);
                                if (navigator.share) {
                                    try {
                                        await navigator.share({ title: seg.title, text: seg.content, url });
                                    } catch {
                                    }
                                } else if (navigator.clipboard) {
                                    await navigator.clipboard.writeText(url);
                                    toast.success('Link copied.');
                                }
                            }}
                            aria-label="Share segment"
                            className="min-h-[32px] px-1 flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                        >
                            <ShareLinearIcon className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const handleToggleLike = async () => {
        if (!post) return;
        const nextLiked = !liked;
        setLiked(nextLiked);
        setLikeCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));
        try {
            await api.post(`/posts/${post.id}/like`);
        } catch {
            setLiked(!nextLiked);
            setLikeCount((c) => Math.max(0, c + (nextLiked ? -1 : 1)));
        }
    };

    const updateCommentInTree = (
        list: CommentItem[],
        targetId: number,
        updater: (item: CommentItem) => CommentItem
    ): CommentItem[] =>
        list.map((item) => {
            if (item.id === targetId) return updater(item);
            if (item.replies?.length) {
                return { ...item, replies: updateCommentInTree(item.replies, targetId, updater) };
            }
            return item;
        });

    const toggleCommentLike = async (c: CommentItem) => {
        const nextLiked = !c.likedByCurrentUser;
        const nextCount = Math.max(0, (c.likeCount || 0) + (nextLiked ? 1 : -1));
        setComments((prev) =>
            updateCommentInTree(prev, c.id, (item) => ({
                ...item,
                likedByCurrentUser: nextLiked,
                likeCount: nextCount,
            }))
        );
        try {
            const { data } = await api.post<{ liked: boolean; likeCount: number }>(`/posts/comments/${c.id}/like`);
            setComments((prev) =>
                updateCommentInTree(prev, c.id, (item) => ({
                    ...item,
                    likedByCurrentUser: data.liked,
                    likeCount: data.likeCount,
                }))
            );
        } catch {
            setComments((prev) =>
                updateCommentInTree(prev, c.id, (item) => ({
                    ...item,
                    likedByCurrentUser: c.likedByCurrentUser,
                    likeCount: c.likeCount,
                }))
            );
        }
    };

    const toggleCommentBookmark = async (c: CommentItem) => {
        const nextBookmarked = !c.bookmarkedByCurrentUser;
        const nextCount = Math.max(0, (c.bookmarkCount || 0) + (nextBookmarked ? 1 : -1));
        setComments((prev) =>
            updateCommentInTree(prev, c.id, (item) => ({
                ...item,
                bookmarkedByCurrentUser: nextBookmarked,
                bookmarkCount: nextCount,
            }))
        );
        try {
            const { data } = await api.post<{ bookmarked: boolean; bookmarkCount: number }>(`/posts/comments/${c.id}/bookmark`);
            setComments((prev) =>
                updateCommentInTree(prev, c.id, (item) => ({
                    ...item,
                    bookmarkedByCurrentUser: data.bookmarked,
                    bookmarkCount: data.bookmarkCount,
                }))
            );
        } catch {
            setComments((prev) =>
                updateCommentInTree(prev, c.id, (item) => ({
                    ...item,
                    bookmarkedByCurrentUser: c.bookmarkedByCurrentUser,
                    bookmarkCount: c.bookmarkCount,
                }))
            );
        }
    };

    const handleSubmitReply = async (e: FormEvent) => {
        e.preventDefault();
        if (!replyTarget || !replyText.trim() || submittingReply) return;
        setSubmittingReply(true);
        try {
            await api.post(`/posts/${postId}/comments`, {
                content: replyText.trim(),
                parentCommentId: replyTarget.rootId,
                replyToName: replyTarget.replyToName,
            });
            setReplyText('');
            setReplyTarget(null);
            fetchComments();
        } catch {
            toast.error("Couldn't post reply.");
        } finally {
            setSubmittingReply(false);
        }
    };

    const renderReplyForm = (authorName: string) => (
        <form ref={replyFormRef} onSubmit={handleSubmitReply} className="pt-2 w-full min-w-0">
            <div className="relative flex items-center w-full min-w-0 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus-within:border-indigo-500 transition-colors">
                <input
                    type="text"
                    enterKeyHint="send"
                    value={replyText}
                    onChange={(e) => {
                        const next = e.target.value;
                        if (replyText.length > 0 && next === '') {
                            setReplyText('');
                            setReplyTarget(null);
                            return;
                        }
                        setReplyText(next);
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                            setReplyText('');
                            setReplyTarget(null);
                        }
                    }}
                    placeholder={`Reply to ${authorName}...`}
                    className="w-full min-w-0 bg-transparent pl-3.5 pr-10 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    autoFocus
                />
                <button
                    type="submit"
                    disabled={!replyText.trim() || submittingReply}
                    onMouseDown={(e) => e.preventDefault()}
                    aria-label="Send reply"
                    className="absolute right-1 w-7 h-7 rounded-full flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 dark:disabled:text-slate-600 transition shrink-0"
                >
                    <ArrowUpLinearIcon className="w-3.5 h-3.5" />
                </button>
            </div>
        </form>
    );

    const handleDeleteComment = (commentId: number) => {
        setPendingDeleteCommentId(commentId);
    };

    const countCommentSubtree = (item: CommentItem): number =>
        1 +
        (item.replies?.reduce(
            (sum, reply) => sum + countCommentSubtree(reply),
            0
        ) ?? 0);

    const findRemovedCount = (list: CommentItem[], targetId: number): number => {
        for (const item of list) {
            if (item.id === targetId) return countCommentSubtree(item);
            if (item.replies?.length) {
                const nested = findRemovedCount(item.replies, targetId);
                if (nested > 0) return nested;
            }
        }
        return 1;
    };

    const removeCommentFromTree = (
        list: CommentItem[],
        targetId: number
    ): CommentItem[] =>
        list
            .filter((item) => item.id !== targetId)
            .map((item) =>
                item.replies?.length
                    ? { ...item, replies: removeCommentFromTree(item.replies, targetId) }
                    : item
            );

    const confirmDeleteComment = async () => {
        if (!pendingDeleteCommentId) return;
        setDeletingComment(true);
        try {
            const removedCount = findRemovedCount(comments, pendingDeleteCommentId);
            await api.delete(`/posts/comments/${pendingDeleteCommentId}`);
            setComments((prev) => removeCommentFromTree(prev, pendingDeleteCommentId));
            setPost((prev) =>
                prev
                    ? {
                          ...prev,
                          commentCount: Math.max(0, (prev.commentCount || 0) - removedCount),
                      }
                    : prev
            );
            setPendingDeleteCommentId(null);
            toast.success('Comment deleted.');
        } catch {
            toast.error("Couldn't delete comment.");
            setPendingDeleteCommentId(null);
        } finally {
            setDeletingComment(false);
        }
    };

    const renderCommentMenu = (item: CommentItem, label = 'Comment options') => (
        <div
            className="relative shrink-0"
            onClick={(e) => e.stopPropagation()}
        >
            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setOpenCommentMenuId((id) => (id === item.id ? null : item.id));
                }}
                aria-label={label}
                className="w-6 h-5 -mr-1 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
            >
                <MenuDotsLinearIcon className="w-4 h-4 rotate-90" />
            </button>
            {openCommentMenuId === item.id && (
                <div className="absolute right-0 top-8 w-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
                    {item.content && (
                        <button
                            type="button"
                            onClick={async () => {
                                setOpenCommentMenuId(null);
                                if (navigator.clipboard) {
                                    await navigator.clipboard.writeText(item.content);
                                    toast.success('Copied.');
                                }
                            }}
                            className="w-full text-left px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            Copy text
                        </button>
                    )}
                    {item.isAuthor && (
                        <button
                            type="button"
                            onClick={() => {
                                setOpenCommentMenuId(null);
                                handleDeleteComment(item.id);
                            }}
                            className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            Delete comment
                        </button>
                    )}
                    {!item.isAuthor && isSuperAdmin && (
                        <button
                            type="button"
                            onClick={() => {
                                setOpenCommentMenuId(null);
                                handleDeleteComment(item.id);
                            }}
                            className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            Delete as Admin
                        </button>
                    )}
                </div>
            )}
        </div>
    );

    const handleConfirmDeletePost = async () => {
        if (!post) return;
        const isMultiPart = threadPosts.length > 1 || (post.threadCount ?? 1) > 1;
        const currentIdx = threadPosts.findIndex((p) => p.id === post.id);
        const isRootSegment = isMultiPart && (currentIdx === 0 || (currentIdx === -1 && (post.threadPosition ?? 0) === 0));
        setDeletingPost(true);
        try {
            await api.delete(`/posts/${post.id}`);
            clearFeedCache();
            setConfirmDeletePostOpen(false);
            toast.success(
                isRootSegment
                    ? 'Thread deleted.'
                    : isMultiPart
                      ? 'Part deleted.'
                      : 'Post deleted.'
            );
            goBack();
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, "Couldn't delete post."));
        } finally {
            setDeletingPost(false);
        }
    };

    const handleConfirmResolve = async () => {
        if (!post) return;
        setResolving(true);
        try {
            const { data } = await api.patch<PostItem>(`/posts/${post.id}/resolve`, { status: 'RESOLVED' });
            setPost(data);
            setConfirmResolveOpen(false);
            toast.success('Marked as resolved.');
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, "Couldn't mark as resolved."));
        } finally {
            setResolving(false);
        }
    };

    const backLabel =
        location.pathname.startsWith('/announcements') || post?.category === 'ANNOUNCEMENT'
            ? 'Back to Announcements'
            : post?.category === 'LOST_AND_FOUND'
              ? 'Back to Lost & Found'
              : 'Back to Posts';

    return (
        <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <header className="sticky top-0 z-10 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur">
                <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                        <button
                            type="button"
                            onClick={goBack}
                            className="min-h-[40px] flex items-center gap-1.5 -ml-1.5 px-2 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800 transition text-sm font-semibold text-slate-700 dark:text-slate-200 truncate"
                            aria-label={backLabel}
                        >
                            <AltArrowLeftLinearIcon className="w-5 h-5 shrink-0" />
                            <span className="truncate">{backLabel}</span>
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-2xl mx-auto px-4 py-3 space-y-3">
                {loadingPost ? (
                    <div className="py-4 space-y-3 animate-pulse">
                        <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                ) : post ? (() => {
                    const currentIdx = threadPosts.findIndex((p) => p.id === post.id);
                    const ancestorSegments = currentIdx > 0 ? threadPosts.slice(0, currentIdx) : [];
                    const nextSegments = currentIdx >= 0 ? threadPosts.slice(currentIdx + 1) : [];
                    const isLostFound = post.category === 'LOST_AND_FOUND';
                    const lfDetails = isLostFound ? parseLostFoundDetails(post) : null;
                    const lfStyle = lfDetails ? LOST_FOUND_META[lfDetails.statusKey] : null;
                    const isPostAuthor = Boolean(post.isAuthor || post.author);
                    return (
                    <>
                    {ancestorSegments.length > 0 && (
                        <div className="flex flex-col">
                            {ancestorSegments.map((seg) => renderThreadSegment(seg, true))}
                        </div>
                    )}
                    <article className={`pb-2.5 space-y-2.5 ${lfStyle ? `${lfStyle.surface} rounded-xl p-3` : nextSegments.length > 0 ? 'border-b border-slate-200/60 dark:border-slate-800/60' : 'border-b border-slate-200 dark:border-slate-800'}`}>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                                <Avatar
                                    src={post.authorAvatarUrl}
                                    name={post.authorName}
                                    sizeClass="w-10 h-10 text-sm font-semibold"
                                    onClick={() => {
                                        if (post.authorUsername) navigate(`/@${encodeURIComponent(post.authorUsername)}`);
                                        else if (post.authorId) navigate(`/profile/${post.authorId}`);
                                    }}
                                />
                                <div className="min-w-0">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (post.authorUsername) navigate(`/@${encodeURIComponent(post.authorUsername)}`);
                                            else if (post.authorId) navigate(`/profile/${post.authorId}`);
                                        }}
                                        className="block max-w-full font-semibold text-[15px] leading-tight text-slate-900 dark:text-slate-100 truncate hover:underline text-left"
                                    >
                                        {post.authorName || 'Utkal Student'}
                                    </button>
                                    {(() => {
                                        const cleanHandle = post.authorUsername
                                            ? post.authorUsername.replace(/[^a-zA-Z0-9_.-]/g, '')
                                            : (post.authorName || 'utkalstudent').toLowerCase().replace(/[^a-z0-9]/g, '');
                                        if (!cleanHandle) return null;
                                        const authorUsername = post.authorUsername;
                                        return authorUsername ? (
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/@${encodeURIComponent(authorUsername)}`)}
                                                className="block max-w-full text-[13px] leading-tight text-slate-500 dark:text-slate-400 truncate hover:underline text-left mt-0.5"
                                            >
                                                @{cleanHandle}
                                            </button>
                                        ) : (
                                            <span className="block max-w-full text-[13px] leading-tight text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                @{cleanHandle}
                                            </span>
                                        );
                                    })()}
                                </div>
                            </div>

                            <div ref={postMenuRef} className="relative shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setMenuOpen((o) => !o)}
                                    aria-label="Post options"
                                    className="w-8 h-8 -mr-1.5 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition shrink-0"
                                >
                                    <MenuDotsLinearIcon className="w-4 h-4 rotate-90" />
                                </button>
                                {menuOpen && (
                                    <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
                                        {isPostAuthor ? (
                                            <>
                                                {isLostFound && post.lostFoundStatus !== 'RESOLVED' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenuOpen(false);
                                                            setConfirmResolveOpen(true);
                                                        }}
                                                        className="w-full text-left px-3 py-2 text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                    >
                                                        Mark as resolved
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setMenuOpen(false);
                                                        setConfirmDeletePostOpen(true);
                                                    }}
                                                    className="w-full text-left px-3 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                >
                                                    Delete
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        setMenuOpen(false);
                                                        if (navigator.clipboard) {
                                                            await navigator.clipboard.writeText(window.location.href);
                                                            toast.success('Link copied.');
                                                        }
                                                    }}
                                                    className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                >
                                                    Copy Link
                                                </button>
                                                {isSuperAdmin && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setMenuOpen(false);
                                                            setConfirmDeletePostOpen(true);
                                                        }}
                                                        className="w-full text-left px-3 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                    >
                                                        Delete as Admin
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setMenuOpen(false);
                                                        toast.info('Post reported.');
                                                    }}
                                                    className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                >
                                                    Report
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {post.category === 'ANNOUNCEMENT' && (() => {
                            const annMeta = post.meta || classifyNotice(post);
                            return (
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    <span className="uppercase tracking-wider text-slate-600 dark:text-slate-300 font-semibold">
                                        {annMeta.category}
                                    </span>
                                    {annMeta.scope && (
                                        <>
                                            <span>·</span>
                                            <span>{annMeta.scope}</span>
                                        </>
                                    )}
                                    {annMeta.isPinned && (
                                        <>
                                            <span>·</span>
                                            <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                                Pinned
                                            </span>
                                        </>
                                    )}
                                </div>
                            );
                        })()}
                        {lfDetails && lfStyle ? (
                            <div className="space-y-1.5">
                                <h2 className="text-[17px] font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 mr-2 align-middle rounded-full text-[11px] font-semibold whitespace-nowrap ${lfStyle.badge}`}>
                                        <lfStyle.Icon className="w-3.5 h-3.5 shrink-0" />
                                        <span>{lfStyle.label}</span>
                                    </span>
                                    {lfDetails.itemName}
                                </h2>
                                {lfDetails.location && (
                                    <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 min-w-0">
                                        <MapPointLinearIcon className="w-3.5 h-3.5 shrink-0" />
                                        <span className="truncate">{lfDetails.location}</span>
                                    </div>
                                )}
                                {lfDetails.messageBody && renderSafeMarkdown(lfDetails.messageBody, 'text-slate-700 dark:text-slate-300')}
                                {((post.imageUrls && post.imageUrls.length > 0) || post.imageUrl) && (
                                    <PostPhotos
                                        images={post.imageUrls && post.imageUrls.length > 0 ? post.imageUrls : [post.imageUrl as string]}
                                        alt={lfDetails.itemName}
                                    />
                                )}
                            </div>
                        ) : (
                            <>
                                {post.category === 'ANNOUNCEMENT' && post.title && (
                                    <h2 className="text-lg font-bold leading-snug text-slate-900 dark:text-slate-100">{post.title}</h2>
                                )}
                                {(() => {
                                    const { displayText, previewUrl } = extractUrlsAndTrim(post.content);
                                    return (
                                        <>
                                            {displayText && renderSafeMarkdown(displayText, 'text-slate-700 dark:text-slate-300')}
                                            {((post.imageUrls && post.imageUrls.length > 0) || post.imageUrl) && (
                                                <PostPhotos
                                                    images={post.imageUrls && post.imageUrls.length > 0 ? post.imageUrls : [post.imageUrl as string]}
                                                    alt={post.title || 'Post attachment'}
                                                />
                                            )}
                                            <UrlPreviewCard text={post.content} url={previewUrl} />
                                        </>
                                    );
                                })()}
                            </>
                        )}
                        {post.category === 'ANNOUNCEMENT' && (post.meta?.issuedBy || post.issuedBy)?.trim() && (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                Issued by{' '}
                                <span className="font-semibold text-slate-700 dark:text-slate-300">
                                    {(post.meta?.issuedBy || post.issuedBy || '').trim()}
                                </span>
                            </div>
                        )}
                        {post.createdAt && (
                            <time dateTime={post.createdAt} className="block text-xs text-slate-500 dark:text-slate-400">
                                {formatExactDateTime(post.createdAt)}
                            </time>
                        )}
                        <div className="pt-1 flex items-center justify-between text-xs">
                            <button
                                type="button"
                                onClick={() => navigate(`/posts/${post.id}/reply`, { state: { post } })}
                                className="font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                            >
                                <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
                                <span>{post.commentCount ?? comments.length}</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleToggleLike}
                                className={`font-medium flex items-center gap-1.5 transition ${
                                    liked
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                                }`}
                            >
                                {liked ? (
                                    <HeartBoldIcon className="w-4 h-4" />
                                ) : (
                                    <HeartLinearIcon className="w-4 h-4" />
                                )}
                                <span>{likeCount}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setBookmarked((b) => !b)}
                                aria-label="Bookmark"
                                className={`font-medium flex items-center gap-1.5 transition ${
                                    bookmarked
                                        ? 'text-indigo-600 dark:text-indigo-400'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                                }`}
                            >
                                {bookmarked ? (
                                    <BookmarkBoldIcon className="w-4 h-4" />
                                ) : (
                                    <BookmarkLinearIcon className="w-4 h-4" />
                                )}
                                <span>{(post.bookmarkCount || 0) + (bookmarked ? 1 : 0)}</span>
                            </button>

                            <button
                                type="button"
                                onClick={async () => {
                                    const url = getItemShareUrl(post);
                                    if (navigator.share) {
                                        try {
                                            await navigator.share({ title: post.title, text: post.content, url });
                                        } catch {
                                        }
                                    } else if (navigator.clipboard) {
                                        await navigator.clipboard.writeText(url);
                                        toast.success('Link copied.');
                                    }
                                }}
                                aria-label="Share"
                                className="font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                            >
                                <ShareLinearIcon className="w-4 h-4" />
                            </button>
                        </div>
                    </article>
                    {nextSegments.length > 0 && (
                        <div className="pt-2.5 pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-col">
                            {nextSegments.map((seg, idx) =>
                                renderThreadSegment(seg, idx < nextSegments.length - 1)
                            )}
                        </div>
                    )}
                    </>
                    );
                })() : (
                    <div className="py-12 text-center space-y-3">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            We couldn&apos;t find that post.
                        </p>
                        <button
                            type="button"
                            onClick={goBack}
                            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                            {backLabel}
                        </button>
                    </div>
                )}

                {!post && !loadingPost ? null : loadingComments ? (
                    <div className="space-y-3 pt-1">
                        {[0, 1].map((i) => (
                            <div key={i} className="py-2 space-y-2 animate-pulse">
                                <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                                <div className="h-3 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    <div className="py-3 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                        <span>{error}</span>
                        <button
                            type="button"
                            onClick={fetchComments}
                            className="font-semibold underline"
                        >
                            Retry
                        </button>
                    </div>
                ) : comments.length > 0 ? (
                    <div className="space-y-1">
                        {threadPosts.length > 1 && (
                            <div className="pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                                Replies to this post
                            </div>
                        )}
                        {comments.map((c) => (
                            <div key={c.id} id={`comment-${c.id}`} className="py-2 flex items-start gap-3">
                                <Avatar
                                    src={c.authorAvatarUrl}
                                    name={c.authorName}
                                    sizeClass="w-7 h-7 text-xs font-semibold"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (c.authorUsername) navigate(`/@${encodeURIComponent(c.authorUsername)}`);
                                        else if (c.authorId) navigate(`/profile/${c.authorId}`);
                                    }}
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-start justify-between gap-2 min-w-0">
                                    <InlineAuthorRow
                                        name={c.authorName}
                                        username={c.authorUsername}
                                        authorId={c.authorId}
                                        timeText={c.createdAt ? formatRelativeTime(c.createdAt) : ''}
                                        size="xs"
                                    />
                                    {renderCommentMenu(c)}
                                </div>
                                <div className="text-sm text-slate-700 dark:text-slate-300 space-y-2">
                                    {c.replyToName && (
                                        <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mr-1.5">
                                            @{c.replyToName}
                                        </span>
                                    )}
                                    {c.content && (
                                        <div>
                                            <div className={isLongText(c.content) && !expandedTextIds.has(c.id) ? 'line-clamp-4' : ''}>
                                                {renderSafeMarkdown(c.content)}
                                            </div>
                                            {isLongText(c.content) && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        toggleTextExpand(c.id);
                                                    }}
                                                    className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                                >
                                                    {expandedTextIds.has(c.id) ? 'Show less' : 'Show more'}
                                                </button>
                                            )}
                                        </div>
                                    )}
                                    {c.media && c.media.length > 0 && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                            {c.media.map((m, idx) =>
                                                m.type === 'video' ? (
                                                    <video
                                                        key={idx}
                                                        src={m.url}
                                                        controls
                                                        preload="metadata"
                                                        className="w-full rounded-xl max-h-72 bg-black"
                                                    />
                                                ) : (
                                                    <a
                                                        key={idx}
                                                        href={m.url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <img
                                                            src={m.url}
                                                            alt="Comment attachment"
                                                            className="w-full rounded-xl max-h-72 object-cover"
                                                        />
                                                    </a>
                                                )
                                            )}
                                        </div>
                                    )}
                                    <div className="pt-1 flex items-center justify-between max-w-xs text-xs text-slate-500 dark:text-slate-400">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                toggleCommentLike(c);
                                            }}
                                            className={`min-h-[36px] px-1 flex items-center gap-1 transition ${
                                                c.likedByCurrentUser
                                                    ? 'text-rose-600 dark:text-rose-400'
                                                    : 'hover:text-rose-600 dark:hover:text-rose-400'
                                            }`}
                                        >
                                            {c.likedByCurrentUser ? (
                                                <HeartBoldIcon className="w-4 h-4" />
                                            ) : (
                                                <HeartLinearIcon className="w-4 h-4" />
                                            )}
                                            <span>{c.likeCount || 0}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                setReplyTarget({
                                                    commentId: c.id,
                                                    rootId: c.id,
                                                    replyToName: c.authorName,
                                                });
                                                setReplyText('');
                                            }}
                                            className="min-h-[36px] px-1 flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                                        >
                                            <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
                                            <span>Reply</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                toggleCommentBookmark(c);
                                            }}
                                            aria-label="Bookmark comment"
                                            className={`min-h-[36px] px-1 flex items-center gap-1 transition ${
                                                c.bookmarkedByCurrentUser
                                                    ? 'text-indigo-600 dark:text-indigo-400'
                                                    : 'hover:text-indigo-600 dark:hover:text-indigo-400'
                                            }`}
                                        >
                                            {c.bookmarkedByCurrentUser ? (
                                                <BookmarkBoldIcon className="w-4 h-4" />
                                            ) : (
                                                <BookmarkLinearIcon className="w-4 h-4" />
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={async (e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                const url = `${window.location.origin}/posts/${postId}#comment-${c.id}`;
                                                if (navigator.share) {
                                                    try {
                                                        await navigator.share({ text: c.content || 'Comment', url });
                                                    } catch {
                                                    }
                                                } else if (navigator.clipboard) {
                                                    await navigator.clipboard.writeText(url);
                                                }
                                            }}
                                            aria-label="Share comment"
                                            className="min-h-[36px] px-1 flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                                        >
                                            <ShareLinearIcon className="w-4 h-4" />
                                        </button>
                                    </div>
                                    {replyTarget?.commentId === c.id && renderReplyForm(c.authorName)}
                                    {c.replies && c.replies.length > 0 && (
                                        !isThreadExpanded(c) ? (
                                            <button
                                                type="button"
                                                aria-expanded={false}
                                                aria-controls={`replies-${c.id}`}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    toggleThread(c);
                                                }}
                                                className="mt-1 inline-flex items-center gap-1.5 py-1.5 text-[13px] font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline transition-colors"
                                            >
                                                <AltArrowDownLinearIcon className="w-3.5 h-3.5 shrink-0" />
                                                <span>
                                                    Show {c.replies.length} {c.replies.length === 1 ? 'reply' : 'replies'}
                                                </span>
                                            </button>
                                        ) : (
                                            <div id={`replies-${c.id}`} className="mt-1.5 pl-3 space-y-2.5">
                                                {c.replies.map((r) => (
                                                <div key={r.id} id={`comment-${r.id}`} className="pt-2 flex items-start gap-2.5">
                                                    <Avatar
                                                        src={r.authorAvatarUrl}
                                                        name={r.authorName}
                                                        sizeClass="w-6 h-6 text-[11px] font-semibold"
                                                        onClick={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            if (r.authorUsername) navigate(`/@${encodeURIComponent(r.authorUsername)}`);
                                                            else if (r.authorId) navigate(`/profile/${r.authorId}`);
                                                        }}
                                                    />
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                    <div className="flex items-start justify-between gap-2 min-w-0">
                                                        <InlineAuthorRow
                                                            name={r.authorName}
                                                            username={r.authorUsername}
                                                            authorId={r.authorId}
                                                            timeText={r.createdAt ? formatRelativeTime(r.createdAt) : ''}
                                                            size="xs"
                                                        />
                                                        {renderCommentMenu(r, 'Reply options')}
                                                    </div>
                                                    <div className="text-sm text-slate-700 dark:text-slate-300 space-y-1">
                                                        {r.replyToName && (
                                                            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mr-1.5">
                                                                @{r.replyToName}
                                                            </span>
                                                        )}
                                                        {r.content && renderSafeMarkdown(r.content)}
                                                        <div className="pt-1 flex items-center justify-between max-w-xs text-xs text-slate-500 dark:text-slate-400">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    toggleCommentLike(r);
                                                                }}
                                                                className={`min-h-[36px] px-1 flex items-center gap-1 transition ${
                                                                    r.likedByCurrentUser
                                                                        ? 'text-rose-600 dark:text-rose-400'
                                                                        : 'hover:text-rose-600 dark:hover:text-rose-400'
                                                                }`}
                                                            >
                                                                {r.likedByCurrentUser ? (
                                                                    <HeartBoldIcon className="w-4 h-4" />
                                                                ) : (
                                                                    <HeartLinearIcon className="w-4 h-4" />
                                                                )}
                                                                <span>{r.likeCount || 0}</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    setReplyTarget({
                                                                        commentId: r.id,
                                                                        rootId: c.id,
                                                                        replyToName: r.authorName,
                                                                    });
                                                                    setReplyText('');
                                                                }}
                                                                className="min-h-[36px] px-1 flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                                                            >
                                                                <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
                                                                <span>Reply</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    toggleCommentBookmark(r);
                                                                }}
                                                                aria-label="Bookmark reply"
                                                                className={`min-h-[36px] px-1 flex items-center gap-1 transition ${
                                                                    r.bookmarkedByCurrentUser
                                                                        ? 'text-indigo-600 dark:text-indigo-400'
                                                                        : 'hover:text-indigo-600 dark:hover:text-indigo-400'
                                                                }`}
                                                            >
                                                                {r.bookmarkedByCurrentUser ? (
                                                                    <BookmarkBoldIcon className="w-4 h-4" />
                                                                ) : (
                                                                    <BookmarkLinearIcon className="w-4 h-4" />
                                                                )}
                                                            </button>
                                                        </div>
                                                        {replyTarget?.commentId === r.id && renderReplyForm(r.authorName)}
                                                    </div>
                                                    </div>
                                                </div>
                                            ))}
                                            <button
                                                type="button"
                                                aria-expanded={true}
                                                aria-controls={`replies-${c.id}`}
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    toggleThread(c);
                                                }}
                                                className="inline-flex items-center gap-1.5 py-1.5 text-[13px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:underline transition-colors"
                                            >
                                                <AltArrowUpLinearIcon className="w-3.5 h-3.5 shrink-0" />
                                                <span>Hide replies</span>
                                            </button>
                                        </div>
                                        )
                                    )}
                                </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : null}
            </main>
            <ConfirmModal
                isOpen={Boolean(pendingDeleteCommentId)}
                title="Delete this comment?"
                message="This action cannot be undone."
                cancelLabel="Keep comment"
                confirmLabel="Delete comment"
                destructive
                loading={deletingComment}
                onCancel={() => setPendingDeleteCommentId(null)}
                onConfirm={confirmDeleteComment}
            />
            <ConfirmModal
                isOpen={confirmResolveOpen}
                title="Mark as resolved?"
                message="Once marked as resolved, this item cannot be reopened."
                cancelLabel="Cancel"
                confirmLabel="Mark as resolved"
                loading={resolving}
                onCancel={() => setConfirmResolveOpen(false)}
                onConfirm={handleConfirmResolve}
            />
            {(() => {
                const isMultiPart =
                    Boolean(post) &&
                    (threadPosts.length > 1 || (post?.threadCount ?? 1) > 1);
                const currentIdx = post
                    ? threadPosts.findIndex((p) => p.id === post.id)
                    : -1;
                const isRootSegment =
                    isMultiPart &&
                    (currentIdx === 0 ||
                        (currentIdx === -1 && (post?.threadPosition ?? 0) === 0));
                return (
                    <ConfirmModal
                        isOpen={confirmDeletePostOpen}
                        title={
                            isRootSegment
                                ? 'Delete this thread?'
                                : isMultiPart
                                  ? 'Delete this part?'
                                  : 'Delete this post?'
                        }
                        message={
                            isRootSegment
                                ? 'This removes every part of the thread and its replies.'
                                : isMultiPart
                                  ? 'The remaining parts of the thread will stay intact.'
                                  : 'This action cannot be undone.'
                        }
                        cancelLabel="Keep"
                        confirmLabel={
                            isRootSegment
                                ? 'Delete thread'
                                : isMultiPart
                                  ? 'Delete part'
                                  : 'Delete post'
                        }
                        destructive
                        loading={deletingPost}
                        onCancel={() => setConfirmDeletePostOpen(false)}
                        onConfirm={handleConfirmDeletePost}
                    />
                );
            })()}
        </div>
    );
}
