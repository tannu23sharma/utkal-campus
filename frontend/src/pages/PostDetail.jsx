import { useSmartBack } from '../utils/useSmartBack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AltArrowDownLinearIcon, AltArrowLeftLinearIcon, AltArrowUpLinearIcon, ArrowUpLinearIcon, BookmarkBoldIcon, BookmarkLinearIcon, ChatRoundDotsLinearIcon, HeartBoldIcon, HeartLinearIcon, MenuDotsLinearIcon, ShareLinearIcon } from '@solar-icons/react';
import api from '../api/axios';
import { formatRelativeTime } from '../utils/formatTime';
import { renderSafeMarkdown } from '../utils/renderSafeMarkdown';
import ConfirmModal from '../components/ConfirmModal';
import UrlPreviewCard from '../components/UrlPreviewCard';

export default function PostDetail() {
    const { postId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [post, setPost] = useState(location.state?.post || null);
    const backFallback =
        location.pathname.startsWith('/announcements') || post?.category === 'ANNOUNCEMENT'
            ? '/#announcements'
            : post?.category === 'LOST_AND_FOUND'
              ? '/#lost-found'
              : post?.category === 'RESOURCE'
                ? '/#resources'
                : '/#posts';
    const goBack = useSmartBack(backFallback, { preferFallback: true });
    const [loadingPost, setLoadingPost] = useState(!location.state?.post);
    const [comments, setComments] = useState([]);
    const [loadingComments, setLoadingComments] = useState(true);
    const [error, setError] = useState('');
    const [liked, setLiked] = useState(Boolean(location.state?.post?.likedByCurrentUser));
    const [likeCount, setLikeCount] = useState(location.state?.post?.likeCount ?? 0);
    const [bookmarked, setBookmarked] = useState(() =>
        JSON.parse(localStorage.getItem('bookmarkedPosts') || '[]').includes(Number(postId))
    );

    const toggleBookmark = () => {
        const id = Number(postId);
        const saved = JSON.parse(localStorage.getItem('bookmarkedPosts') || '[]');
        const next = bookmarked ? saved.filter((x) => x !== id) : [...saved, id];
        localStorage.setItem('bookmarkedPosts', JSON.stringify(next));
        if (!bookmarked) api.post(`/posts/${id}/bookmark`).catch(() => {});
        setBookmarked(!bookmarked);
    };
    const [menuOpen, setMenuOpen] = useState(false);
    const [openCommentMenuId, setOpenCommentMenuId] = useState(null);
    const [pendingDeleteCommentId, setPendingDeleteCommentId] = useState(null);
    const [deletingComment, setDeletingComment] = useState(false);
    const [replyTarget, setReplyTarget] = useState(null); // { commentId, rootId, replyToName }
    const [replyText, setReplyText] = useState('');
    const [submittingReply, setSubmittingReply] = useState(false);
    const replyFormRef = useRef(null);

    useEffect(() => {
        if (!replyTarget) return;
        const onPointerDown = (e) => {
            if (replyFormRef.current && !replyFormRef.current.contains(e.target)) {
                setReplyTarget(null);
                setReplyText('');
            }
        };
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [replyTarget]);
    const [expandedTextIds, setExpandedTextIds] = useState(() => new Set());
    const [expandedThreadIds, setExpandedThreadIds] = useState(() => new Set());
    const [collapsedThreadIds, setCollapsedThreadIds] = useState(() => new Set());

    const isLongText = (text) =>
        Boolean(text && (text.length > 220 || text.split('\n').length > 4));

    const toggleTextExpand = (id) => {
        setExpandedTextIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const isThreadExpanded = (c) => {
        if (!c.replies || c.replies.length === 0) return false;
        if (expandedThreadIds.has(c.id)) return true;
        if (collapsedThreadIds.has(c.id)) return false;
        return c.replies.length <= 2;
    };

    const toggleThread = (c) => {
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

    useEffect(() => {
        const match = location.hash?.match(/^#comment-(\d+)$/);
        if (!match || comments.length === 0) return;
        const targetId = Number(match[1]);
        setExpandedTextIds((prev) => new Set(prev).add(targetId));
        for (const c of comments) {
            if (c.replies?.some((r) => r.id === targetId)) {
                setExpandedThreadIds((prev) => new Set(prev).add(c.id));
                break;
            }
        }
        setTimeout(() => {
            document.getElementById(`comment-${targetId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    }, [location.hash, comments]);

    useEffect(() => {
        if (!openCommentMenuId) return;
        const onKeyDown = (e) => {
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
            const { data } = await api.get('/posts');
            const list = Array.isArray(data) ? data : data?.content || [];
            const found = list.find((p) => String(p.id) === String(postId));
            if (found) {
                setPost(found);
                setLiked(Boolean(found.likedByCurrentUser));
                setLikeCount(found.likeCount ?? 0);
            }
        } catch {
            // handled by comments/empty state
        } finally {
            setLoadingPost(false);
        }
    }, [post, postId]);

    const fetchComments = useCallback(async () => {
        setLoadingComments(true);
        setError('');
        try {
            const { data } = await api.get(`/posts/${postId}/comments`);
            setComments(Array.isArray(data) ? data : []);
        } catch {
            setError('Could not load comments.');
        } finally {
            setLoadingComments(false);
        }
    }, [postId]);

    useEffect(() => {
        fetchPost();
        fetchComments();
    }, [fetchPost, fetchComments]);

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

    const updateCommentInTree = (list, targetId, updater) =>
        list.map((item) => {
            if (item.id === targetId) return updater(item);
            if (item.replies?.length) {
                return { ...item, replies: updateCommentInTree(item.replies, targetId, updater) };
            }
            return item;
        });

    const toggleCommentLike = async (c) => {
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
            const { data } = await api.post(`/posts/comments/${c.id}/like`);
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

    const toggleCommentBookmark = async (c) => {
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
            const { data } = await api.post(`/posts/comments/${c.id}/bookmark`);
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

    const handleSubmitReply = async (e) => {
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
            setError('Failed to post reply.');
        } finally {
            setSubmittingReply(false);
        }
    };

    const renderReplyForm = (authorName) => (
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

    const handleDeleteComment = (commentId) => {
        setPendingDeleteCommentId(commentId);
    };

    const confirmDeleteComment = async () => {
        if (!pendingDeleteCommentId) return;
        setDeletingComment(true);
        try {
            await api.delete(`/posts/comments/${pendingDeleteCommentId}`);
            setComments((prev) => prev.filter((c) => c.id !== pendingDeleteCommentId));
            setPost((prev) =>
                prev ? { ...prev, commentCount: Math.max(0, (prev.commentCount || 1) - 1) } : prev
            );
            setPendingDeleteCommentId(null);
        } catch {
            setError('Failed to delete comment.');
            setPendingDeleteCommentId(null);
        } finally {
            setDeletingComment(false);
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

            <main className="max-w-2xl mx-auto px-4 py-4 space-y-4">
                {loadingPost ? (
                    <div className="py-4 space-y-3 animate-pulse">
                        <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                ) : post ? (
                    <article className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (post.authorUsername) navigate(`/@${encodeURIComponent(post.authorUsername)}`);
                                        else if (post.authorId) navigate(`/profile/${post.authorId}`);
                                    }}
                                    className="w-9 h-9 rounded-full overflow-hidden bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-sm font-semibold shrink-0 hover:opacity-85 transition"
                                >
                                    {post.authorAvatarUrl ? (
                                        <img
                                            src={post.authorAvatarUrl}
                                            alt={post.authorName || 'User'}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        (post.authorName || 'U').charAt(0).toUpperCase()
                                    )}
                                </button>
                                <div className="flex items-center gap-1.5 min-w-0 text-sm">
                                    {post.category === 'ANNOUNCEMENT' && post.issuedBy?.trim() ? (
                                        <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                                            Issued by <span className="font-semibold text-slate-900 dark:text-slate-100">{post.issuedBy.trim()}</span>
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (post.authorUsername) navigate(`/@${encodeURIComponent(post.authorUsername)}`);
                                                else if (post.authorId) navigate(`/profile/${post.authorId}`);
                                            }}
                                            className="font-semibold text-slate-900 dark:text-slate-100 truncate hover:underline text-left"
                                        >
                                            {post.authorName}
                                        </button>
                                    )}
                                    <span className="text-slate-400 shrink-0">·</span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                                        {post.createdAt ? formatRelativeTime(post.createdAt) : ''}
                                    </span>
                                </div>
                            </div>

                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setMenuOpen((o) => !o)}
                                    aria-label="Post options"
                                    className="p-2 -mr-2 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
                                >
                                    <MenuDotsLinearIcon className="w-4 h-4 rotate-90" />
                                </button>
                                {menuOpen && (
                                    <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
                                        {post.isAuthor ? (
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    setMenuOpen(false);
                                                    try {
                                                        await api.delete(`/posts/${post.id}`);
                                                        goBack();
                                                    } catch {
                                                        setError('Failed to delete post.');
                                                    }
                                                }}
                                                className="w-full text-left px-3 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                            >
                                                Delete Post
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        setMenuOpen(false);
                                                        if (navigator.clipboard) {
                                                            await navigator.clipboard.writeText(window.location.href);
                                                        }
                                                    }}
                                                    className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                >
                                                    Copy Link
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setMenuOpen(false);
                                                        alert('Post reported. Thank you for helping keep Utkal Campus safe.');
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
                        {post.title && <h2 className="text-base font-semibold">{post.title}</h2>}
                        <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                            {renderSafeMarkdown(post.content)}
                        </p>
                        <UrlPreviewCard text={post.content} />
                        <div className="pt-2 flex items-center justify-between text-xs">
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
                                onClick={() => navigate(`/posts/${post.id}/reply`, { state: { post } })}
                                className="font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                            >
                                <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
                                <span>{post.commentCount ?? comments.length}</span>
                            </button>

                            <button
                                type="button"
                                onClick={toggleBookmark}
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
                                    const url = window.location.href;
                                    if (navigator.share) {
                                        try {
                                            await navigator.share({ title: post.title, text: post.content, url });
                                        } catch {
                                            // User cancelled share
                                        }
                                    } else if (navigator.clipboard) {
                                        await navigator.clipboard.writeText(url);
                                    }
                                }}
                                aria-label="Share"
                                className="font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                            >
                                <ShareLinearIcon className="w-4 h-4" />
                            </button>
                        </div>
                    </article>
                ) : null}

                {/* Comments List */}
                {loadingComments ? (
                    <div className="space-y-3 pt-1">
                        {[0, 1].map((i) => (
                            <div key={i} className="py-2 space-y-2 animate-pulse">
                                <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                                <div className="h-3 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    <div className="py-3 flex items-center justify-between text-xs text-rose-600 dark:text-rose-400">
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
                        {comments.map((c) => (
                            <div key={c.id} className="py-2.5 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                if (c.authorUsername) navigate(`/@${encodeURIComponent(c.authorUsername)}`);
                                                else if (c.authorId) navigate(`/profile/${c.authorId}`);
                                            }}
                                            className="w-7 h-7 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-xs font-semibold hover:opacity-85 transition shrink-0"
                                        >
                                            {c.authorAvatarUrl ? (
                                                <img
                                                    src={c.authorAvatarUrl}
                                                    alt={c.authorName || 'User'}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                (c.authorName || 'U').charAt(0).toUpperCase()
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                if (c.authorUsername) navigate(`/@${encodeURIComponent(c.authorUsername)}`);
                                                else if (c.authorId) navigate(`/profile/${c.authorId}`);
                                            }}
                                            className="text-xs font-semibold hover:underline"
                                        >
                                            {c.authorName}
                                        </button>
                                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                            {c.createdAt ? formatRelativeTime(c.createdAt) : ''}
                                        </span>
                                    </div>
                                    <div
                                        className="relative shrink-0"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                setOpenCommentMenuId((id) => (id === c.id ? null : c.id));
                                            }}
                                            aria-label="Comment options"
                                            className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                        >
                                            <MenuDotsLinearIcon className="w-4 h-4 rotate-90" />
                                        </button>
                                        {openCommentMenuId === c.id && (
                                            <div className="absolute right-0 top-8 w-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
                                                {c.content && (
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            setOpenCommentMenuId(null);
                                                            if (navigator.clipboard) {
                                                                await navigator.clipboard.writeText(c.content);
                                                            }
                                                        }}
                                                        className="w-full text-left px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                    >
                                                        Copy text
                                                    </button>
                                                )}
                                                {c.isAuthor && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setOpenCommentMenuId(null);
                                                            handleDeleteComment(c.id);
                                                        }}
                                                        className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                    >
                                                        Delete comment
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="text-sm text-slate-700 dark:text-slate-300 pl-9 space-y-2">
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
                                    {/* Comment Action Bar */}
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
                                                        // cancelled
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
                                    {/* Bounded Layer 3 Replies (collapsible flat chronological tail) */}
                                    {c.replies && c.replies.length > 0 && (
                                        !isThreadExpanded(c) ? (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    toggleThread(c);
                                                }}
                                                className="mt-1.5 pl-4 border-l border-slate-200 dark:border-slate-800 flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                            >
                                                <AltArrowDownLinearIcon className="w-3.5 h-3.5" />
                                                <span>
                                                    Show {c.replies.length} {c.replies.length === 1 ? 'reply' : 'replies'}
                                                </span>
                                            </button>
                                        ) : (
                                            <div className="mt-2 pl-4 border-l border-slate-200 dark:border-slate-800 space-y-3">
                                                {c.replies.map((r) => (
                                                <div key={r.id} id={`comment-${r.id}`} className="pt-2 space-y-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    if (r.authorId) navigate(`/profile/${r.authorId}`);
                                                                }}
                                                                className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center text-[11px] font-semibold shrink-0"
                                                            >
                                                                {(r.authorName || 'U').charAt(0).toUpperCase()}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    if (r.authorId) navigate(`/profile/${r.authorId}`);
                                                                }}
                                                                className="text-xs font-semibold truncate hover:underline"
                                                            >
                                                                {r.authorName}
                                                            </button>
                                                            <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                                                                {r.createdAt ? formatRelativeTime(r.createdAt) : ''}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="text-sm text-slate-700 dark:text-slate-300 pl-8 space-y-1">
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
                                            ))}
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    toggleThread(c);
                                                }}
                                                className="flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                                            >
                                                <AltArrowUpLinearIcon className="w-3.5 h-3.5" />
                                                <span>Hide replies</span>
                                            </button>
                                        </div>
                                        )
                                    )}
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
        </div>
    );
}
