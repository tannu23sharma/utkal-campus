
import type { FormEvent } from 'react';
import api from "@/lib/apiClient";
import type { CommentItem, PostItem, UserProfile } from '@/types/campus';
import { formatRelativeTime } from '../utils/formatTime';
import { useCallback, useState } from 'react';
import { useDismiss } from '../hooks/useDismiss';
import { useNavigate } from "@/lib/navigation";
import {
    BookmarkBoldIcon,
    BookmarkLinearIcon,
    ChatRoundDotsLinearIcon,
    MenuDotsBoldIcon,
    ShareLinearIcon,
} from '@solar-icons/react';
import HeartBurst from './HeartBurst';
import ConfirmModal from './ConfirmModal';
import ReportPostSheet from './ReportPostSheet';
import { savePostMorphOrigin } from '../utils/postMorph';
import { saveComposeOrigin } from '../utils/composeMorph';
import { setCachedPost } from '../utils/feedCache';
import { waitForPressFeedback } from '../utils/pressFeedback';
import { playSound } from '@/lib/sounds';
import UrlPreviewCard from './UrlPreviewCard';
import { renderSafeMarkdown } from '../utils/renderSafeMarkdown';
import { extractUrlsAndTrim } from '../utils/extractFirstUrl';
import { readStorageJson } from '../utils/storage';
import Avatar from './Avatar';
import { ContentCardMenu, type ContentCardMenuItem } from './ContentCard';
import InlineAuthorRow from './InlineAuthorRow';
import OdometerCount from './OdometerCount';
import { useToast } from '../context/ToastContext';
import { getItemSharePath, getItemShareUrl } from '../utils/shareUrl';
import { LOST_FOUND_META, parseLostFoundDetails } from '../utils/claimDesk';
import PostPhotos from './PostPhotos';
import PostEmbedBox from './PostEmbedBox';

const prefetchedPostIds = new Set<number>();


interface PostCardProps {
    post: PostItem;
    onToggleLike: () => void;
    onResolve?: (nextStatus: string) => void;
    onDelete: () => void;
    onPostUpdated?: (updated: PostItem) => void;
    onCommentAdded?: () => void;
    onCommentDeleted?: () => void;
    hideBottomDivider?: boolean;
}

export default function PostCard({
    post,
    onToggleLike,
    onResolve,
    onDelete,
    onPostUpdated: _onPostUpdated,
    onCommentAdded,
    onCommentDeleted,
    hideBottomDivider = false,
}: PostCardProps) {
    const [showComments, setShowComments] = useState(false);
    const navigate = useNavigate();
    const toast = useToast();
    const [comments, setComments] = useState<CommentItem[]>([]);
    const [loadingComments, setLoadingComments] = useState(false);

    const [showMenu, setShowMenu] = useState(false);
    const closeMenu = useCallback(() => setShowMenu(false), []);
    const menuRef = useDismiss<HTMLDivElement>(showMenu, closeMenu, { closeOnScroll: true });
    const [copied, setCopied] = useState(false);
    const [bookmarked, setBookmarked] = useState(() => {
        const saved = readStorageJson<number[]>('bookmarkedPosts', []);
        return Array.isArray(saved) && saved.includes(post.id);
    });

    const toggleBookmark = () => {
        const wasBookmarked = bookmarked;
        const saved = readStorageJson<number[]>('bookmarkedPosts', []);
        const prevList = Array.isArray(saved) ? saved : [];
        const nextList = wasBookmarked
            ? prevList.filter((id) => id !== post.id)
            : prevList.includes(post.id)
              ? prevList
              : [...prevList, post.id];
        localStorage.setItem('bookmarkedPosts', JSON.stringify(nextList));
        setBookmarked(!wasBookmarked);
        if (!wasBookmarked) {
            api.post(`/posts/${post.id}/bookmark`).catch(() => {
                localStorage.setItem('bookmarkedPosts', JSON.stringify(prevList));
                setBookmarked(wasBookmarked);
                toast.error("Couldn't update bookmark. Please try again.");
            });
        }
    };

    const [replyText, setReplyText] = useState('');
    const [replyingTo, setReplyingTo] = useState<{ id: number; authorName: string } | null>(null);

    const loadComments = async () => {
        setLoadingComments(true);
        try {
            const { data } = await api.get<CommentItem[]>(`/posts/${post.id}/comments`);
            setComments(data);
        } finally {
            setLoadingComments(false);
        }
    };

    const handleToggleComments = () => {
        const next = !showComments;
        setShowComments(next);
        if (next) loadComments();
    };


    const handleSendComment = async (e: FormEvent) => {
        e.preventDefault();
        if (!replyText.trim()) return;
        await api.post(`/posts/${post.id}/comments`, {
            content: replyText,
            parentCommentId: replyingTo ? replyingTo.id : null,
        });
        setReplyText('');
        setReplyingTo(null);
        onCommentAdded?.();
        loadComments();
    };

    const [pendingDeleteCommentId, setPendingDeleteCommentId] = useState<number | null>(null);
    const [deletingComment, setDeletingComment] = useState(false);
    const [confirmResolveOpen, setConfirmResolveOpen] = useState(false);
    const [reportSheetOpen, setReportSheetOpen] = useState(false);
    const [resolving, setResolving] = useState(false);

    const handleConfirmResolve = async () => {
        if (!onResolve) return;
        setResolving(true);
        try {
            await onResolve('RESOLVED');
            setConfirmResolveOpen(false);
        } finally {
            setResolving(false);
        }
    };

    const handleDeleteComment = (commentId: number) => {
        setPendingDeleteCommentId(commentId);
    };

    const confirmDeleteComment = async () => {
        if (!pendingDeleteCommentId) return;
        setDeletingComment(true);
        try {
            await api.delete(`/posts/comments/${pendingDeleteCommentId}`);
            if (onCommentDeleted) onCommentDeleted();
            loadComments();
            setPendingDeleteCommentId(null);
        } finally {
            setDeletingComment(false);
        }
    };

    const isLostFound = post.category === 'LOST_AND_FOUND';
    const lfDetails = isLostFound ? parseLostFoundDetails(post) : null;
    const lfStyle = lfDetails ? LOST_FOUND_META[lfDetails.statusKey] : null;
    const hasThread = (post.threadCount ?? 0) > 1;

    const prefetchPost = () => {
        if (prefetchedPostIds.has(post.id)) return;
        const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
        if (nav.connection?.saveData) return;
        prefetchedPostIds.add(post.id);
        api.get(`/posts/${post.id}`).catch(() => {
            prefetchedPostIds.delete(post.id);
        });
    };

    return (
        <article
            onMouseEnter={prefetchPost}
            onFocus={prefetchPost}
            onClick={(e) => {
                setCachedPost(post);
                savePostMorphOrigin(e.currentTarget);
                navigate(getItemSharePath(post), { state: { post } });
            }}
            className={`py-2.5 px-2 sm:px-3 ${
                hideBottomDivider || post.category === 'ANNOUNCEMENT' || post.category === 'LOST_AND_FOUND'
                    ? 'border-b-0'
                    : 'border-b border-slate-100 dark:border-slate-800/80'
            } flex flex-col cursor-pointer select-none ${
                lfStyle ? `${lfStyle.surface} rounded-xl mb-1.5 border-b-0` : ''
            }`}
        >
            <div className="flex items-stretch gap-3">
            <div className="flex flex-col items-center shrink-0 w-9">
                <Avatar
                    src={post.authorAvatarUrl}
                    name={post.authorName}
                    fallback="S"
                    sizeClass="w-9 h-9 font-bold text-xs"
                    ariaLabel={`View ${post.authorName || 'Student'}'s profile`}
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (post.authorUsername) navigate(`/@${encodeURIComponent(post.authorUsername)}`);
                        else if (post.authorId) navigate(`/profile/${post.authorId}`);
                    }}
                />
                {hasThread && (
                    <div className="w-[2px] flex-1 rounded-full bg-slate-200 dark:bg-slate-700/80 mt-1.5 mb-0.5 min-h-[16px]" />
                )}
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 min-w-0">
                    <InlineAuthorRow
                        name={post.authorName || 'Student'}
                        username={post.authorUsername}
                        authorId={post.authorId}
                        timeText={formatRelativeTime(post.createdAt)}
                        size="sm"
                    />

                    <div ref={menuRef} className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowMenu((v) => !v);
                            }}
                            aria-label="Post actions"
                            className="w-6 h-5 -mr-1 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                        >
                            <MenuDotsBoldIcon className="w-4 h-4 rotate-90" />
                        </button>
                        {showMenu && (
                            <ContentCardMenu
                                items={
                                    post.isAuthor
                                        ? ([
                                              ...(post.category === 'LOST_AND_FOUND' &&
                                              post.lostFoundStatus !== 'RESOLVED' &&
                                              onResolve
                                                  ? [
                                                        {
                                                            id: 'resolve',
                                                            label: 'Mark as resolved',
                                                            tone: 'success' as const,
                                                            onSelect: () => {
                                                                setShowMenu(false);
                                                                setConfirmResolveOpen(true);
                                                            },
                                                        },
                                                    ]
                                                  : []),
                                            {
                                                id: 'edit',
                                                label: 'Edit',
                                                onSelect: () => {
                                                    const typeParam =
                                                        post.category === 'ANNOUNCEMENT'
                                                            ? 'announcement'
                                                            : post.category === 'LOST_AND_FOUND'
                                                                ? 'lost-found'
                                                                : 'post';
                                                    navigate(`/compose?editPostId=${post.id}&type=${typeParam}`);
                                                },
                                            },
                                              {
                                                  id: 'delete',
                                                  label: 'Delete',
                                                  tone: 'danger' as const,
                                                  onSelect: () => {
                                                      setShowMenu(false);
                                                      onDelete();
                                                  },
                                              },
                                          ] satisfies ContentCardMenuItem[])
                                        : ([
                                              {
                                                  id: 'report',
                                                  label: 'Report post',
                                                  tone: 'danger' as const,
                                                  onSelect: () => {
                                                      setShowMenu(false);
                                                      setReportSheetOpen(true);
                                                  },
                                              },
                                          ] satisfies ContentCardMenuItem[])
                                }
                            />
                        )}
                    </div>
                </div>

                <div>
                {lfDetails && lfStyle ? (
                    <div className="mt-1 space-y-1.5">
                        {lfDetails.messageBody && (
                            <div className="line-clamp-3">
                                {renderSafeMarkdown(lfDetails.messageBody, 'text-slate-700 dark:text-slate-300')}
                            </div>
                        )}
                        <PostEmbedBox post={post} compact />
                    </div>
                ) : (
                    (() => {
                        const { displayText, previewUrl } = extractUrlsAndTrim(post.content);
                        const isOversized = (displayText?.length || 0) > 650;
                        return (
                            <>
                                {displayText && (
                                    <div className={isOversized ? 'line-clamp-6' : ''}>
                                        {renderSafeMarkdown(displayText, 'text-slate-800 dark:text-slate-200')}
                                    </div>
                                )}
                                {post.category === 'ANNOUNCEMENT' && post.title && (
                                    <PostEmbedBox post={post} compact />
                                )}
                                {isOversized && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            navigate(`/posts/${post.id}`, { state: { post } });
                                        }}
                                        className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                    >
                                        Show more
                                    </button>
                                )}
                                <UrlPreviewCard text={post.content} url={previewUrl} />
                            </>
                        );
                    })()
                )}
                    {(() => {
                        const photos =
                            post.imageUrls && post.imageUrls.length > 0
                                ? post.imageUrls
                                : post.imageUrl
                                  ? [post.imageUrl]
                                  : [];
                        if (photos.length === 0) return null;
                        const firstUrl = photos[0].replace(/^https?:\/\/localhost:8080/, '');
                        const isPdfOrDoc = photos.length === 1 && /\.(pdf|docx?|pptx?|txt)$/i.test(firstUrl);
                        return isPdfOrDoc ? (
                            <a
                                href={firstUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-3 flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition text-xs font-medium text-indigo-600 dark:text-indigo-400"
                            >
                                <span>Attached Document</span>
                                <span>Open ↗</span>
                            </a>
                        ) : (
                            <PostPhotos images={photos} alt={post.title} />
                        );
                    })()}
                </div>

            <div
                onClick={(e) => e.stopPropagation()}
                className="pt-0.5 flex items-center justify-between max-w-sm text-xs text-slate-500 dark:text-slate-400"
            >
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            saveComposeOrigin(e.currentTarget);
                            navigate(`/posts/${post.id}/reply`, { state: { post } });
                        }}
                        className="min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-90 transition-[transform,color] duration-150 ease-out"
                    >
                        <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100 shrink-0" />
                        <OdometerCount value={post.commentCount} className="min-w-[2ch] text-left" />
                    </button>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (post.likedByCurrentUser) {
                                playSound('engage.unlike');
                            }
                            onToggleLike();
                        }}
                        className={`min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 transition ${
                            post.likedByCurrentUser
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                        }`}
                    >
                        <HeartBurst liked={Boolean(post.likedByCurrentUser)} />
                        <OdometerCount value={post.likeCount} className="min-w-[2ch] text-left" />
                    </button>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            playSound(bookmarked ? 'engage.unbookmark' : 'engage.bookmark');
                            toggleBookmark();
                        }}
                        aria-label="Bookmark"
                        className={`min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 transition ${
                            bookmarked
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                        }`}
                    >
                        {bookmarked ? (
                            <BookmarkBoldIcon className="w-4 h-4" />
                        ) : (
                            <BookmarkLinearIcon className="w-4 h-4 shrink-0" />
                        )}
                        <OdometerCount value={(post.bookmarkCount || 0) + (bookmarked ? 1 : 0)} className="min-w-[2ch] text-left" />
                    </button>

                    <button
                        type="button"
                        onClick={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const url = getItemShareUrl(post);
                            if (navigator.share) {
                                await waitForPressFeedback();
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
                        className="min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-90 transition-[transform,color] duration-150 ease-out"
                    >
                        <ShareLinearIcon className="w-4 h-4" />
                    </button>
            </div>

            {false && showComments && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    {loadingComments ? (
                        <div className="space-y-2.5">
                            {[0, 1].map((i) => (
                                <div key={i} className="p-3 rounded-lg space-y-2 animate-pulse">
                                    <div className="flex items-center gap-2">
                                        <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                                    </div>
                                    <div className="h-3 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                                </div>
                            ))}
                        </div>
                    ) : comments.length === 0 ? null : (
                        <div className="space-y-2.5">
                            {comments.map((c) => (
                                <div key={c.id} className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-lg space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {c.authorName}
                    </span>
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setReplyingTo({ id: c.id, authorName: c.authorName })}
                                                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                                            >
                                                Reply
                                            </button>
                                            {c.isAuthor && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteComment(c.id)}
                                                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
                                                >
                                                    Delete
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-700 dark:text-slate-300">{c.content}</p>

                                    {c.replies && c.replies.length > 0 && (
                                        <div className="pl-3 mt-2 space-y-1.5">
                                            {c.replies.map((r) => (
                                                <div key={r.id} className="bg-white dark:bg-slate-900 p-2 rounded border border-slate-100 dark:border-slate-800">
                                                    <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {r.authorName}{' '}
                                {r.replyToName && (
                                    <span className="font-normal text-indigo-600 dark:text-indigo-400">
                                  → {r.replyToName}
                                </span>
                                )}
                            </span>
                                                        <div className="flex items-center gap-3">
                                                            <button
                                                                type="button"
                                                                onClick={() => setReplyingTo({ id: r.id, authorName: r.authorName })}
                                                                className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                                                            >
                                                                Reply
                                                            </button>
                                                            {r.isAuthor && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteComment(r.id)}
                                                                    className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline"
                                                                >
                                                                    Delete
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{r.content}</p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    <form onSubmit={handleSendComment} className="space-y-2">
                        {replyingTo && (
                            <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-950 px-2.5 py-1 rounded text-xs text-indigo-700 dark:text-indigo-300">
                                <span>Replying to <strong>{replyingTo?.authorName}</strong></span>
                                <button type="button" onClick={() => setReplyingTo(null)} className="font-bold">
                                    ✕
                                </button>
                            </div>
                        )}
                        <div className="flex items-center gap-2.5">
                            {(() => {
                                const currentUser = readStorageJson<Partial<UserProfile>>('user', {});
                                return (
                                    <Avatar
                                        src={currentUser?.profilePictureUrl}
                                        name={currentUser?.fullName}
                                        sizeClass="w-7 h-7 text-xs font-semibold"
                                    />
                                );
                            })()}
                            <div
                                className={`relative flex-1 flex items-center border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 transition-colors focus-within:border-indigo-400 dark:focus-within:border-indigo-500 ${
                                    replyText.includes('\n') ? 'rounded-2xl' : 'rounded-full'
                                }`}
                            >
                                <textarea
                                    rows={1}
                                    placeholder={
                                        replyingTo
                                            ? `Reply to ${replyingTo?.authorName}...`
                                            : 'Add a comment...'
                                    }
                                    value={replyText}
                                    onChange={(e) => {
                                        setReplyText(e.target.value);
                                        e.target.style.height = 'auto';
                                        e.target.style.height = `${Math.min(e.target.scrollHeight, 96)}px`;
                                    }}
                                    onKeyDown={(e) => {
                                        if (
                                            (e.key === 'Enter' && !e.shiftKey) ||
                                            (e.key === 'Enter' && (e.ctrlKey || e.metaKey))
                                        ) {
                                            e.preventDefault();
                                            if (replyText.trim()) {
                                                handleSendComment(e);
                                            }
                                        }
                                    }}
                                    className="w-full resize-none bg-transparent pl-3.5 pr-12 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none leading-4 max-h-24"
                                />
                                <button
                                    type="submit"
                                    disabled={!replyText.trim()}
                                    aria-label="Send comment"
                                    className={`absolute right-2.5 text-xs font-semibold transition-colors ${
                                        replyText.trim()
                                            ? 'text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300'
                                            : 'text-slate-300 dark:text-slate-600 cursor-default'
                                    }`}
                                >
                                    Post
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}
            </div>
            </div>
            {hasThread && (
                <div className="flex items-center gap-3 pt-1">
                    <div className="w-9 flex justify-center shrink-0">
                        <Avatar
                            src={post.authorAvatarUrl}
                            name={post.authorName}
                            fallback="S"
                            sizeClass="w-5 h-5 font-semibold text-[9px]"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/posts/${post.id}`, { state: { post } });
                        }}
                        className="text-[13px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                    >
                        {`${(post.threadCount ?? 1) - 1} more in thread`}
                    </button>
                </div>
            )}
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
            <ReportPostSheet
                isOpen={reportSheetOpen}
                postId={post.id}
                onClose={() => setReportSheetOpen(false)}
            />
        </article>
    );
}
