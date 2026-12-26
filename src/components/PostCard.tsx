
import type { FormEvent } from 'react';
import api from "@/lib/apiClient";
import type { CommentItem, PostItem, UserProfile } from '@/types/campus';
import { formatRelativeTime } from '../utils/formatTime';
import { useState } from 'react';
import { useNavigate } from "@/lib/navigation";
import {
    BookmarkBoldIcon,
    BookmarkLinearIcon,
    ChatRoundDotsLinearIcon,
    CheckCircleLinearIcon,
    DangerCircleLinearIcon,
    EyeLinearIcon,
    HeartBoldIcon,
    HeartLinearIcon,
    MapPointLinearIcon,
    MenuDotsLinearIcon,
    ShareLinearIcon,
} from '@solar-icons/react';
import ConfirmModal from './ConfirmModal';
import UrlPreviewCard from './UrlPreviewCard';
import { renderSafeMarkdown } from '../utils/renderSafeMarkdown';
import { extractUrlsAndTrim } from '../utils/extractFirstUrl';
import { readStorageJson } from '../utils/storage';
import Avatar from './Avatar';
import InlineAuthorRow from './InlineAuthorRow';
import { useToast } from '../context/ToastContext';
import { getItemSharePath, getItemShareUrl } from '../utils/shareUrl';
const LOST_FOUND_META = {
    LOST: {
        label: 'Lost',
        surface: 'bg-rose-50/60 dark:bg-rose-950/20',
        badge: 'bg-rose-100/80 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
        Icon: DangerCircleLinearIcon,
    },
    FOUND: {
        label: 'Found',
        surface: 'bg-sky-50/60 dark:bg-sky-950/20',
        badge: 'bg-sky-100/80 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
        Icon: EyeLinearIcon,
    },
    RESOLVED: {
        label: 'Resolved',
        surface: 'bg-emerald-50/60 dark:bg-emerald-950/20',
        badge: 'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
        Icon: CheckCircleLinearIcon,
    },
};

function parseLostFoundDetails(post: PostItem) {
    const title = post.title || '';
    const isFoundPrefix = /^\[FOUND\]/i.test(title);
    const statusKey: keyof typeof LOST_FOUND_META =
        post.lostFoundStatus === 'RESOLVED'
            ? 'RESOLVED'
            : post.lostFoundStatus === 'FOUND' || isFoundPrefix
              ? 'FOUND'
              : 'LOST';
    const itemName = title.replace(/^\[(LOST|FOUND|RESOLVED)\]\s*/i, '').trim() || 'Lost & Found Item';
    const rawContent = post.content || '';
    const locationMatch = rawContent.match(/(?:^|\n)\s*Location:\s*(.+)/i);
    const location = locationMatch ? locationMatch[1].trim() : '';
    const messageBody = rawContent
        .replace(/(?:^|\n)\s*Location:\s*.+/gi, '')
        .trim();
    const reopenStatus = isFoundPrefix ? 'FOUND' : 'LOST';
    return { statusKey, itemName, location, messageBody, reopenStatus };
}


interface PostCardProps {
    post: PostItem;
    onToggleLike: () => void;
    onResolve?: (nextStatus: string) => void;
    onDelete: () => void;
    onPostUpdated?: (updated: PostItem) => void;
    onCommentAdded?: () => void;
    onCommentDeleted?: () => void;
}

export default function PostCard({
    post,
    onToggleLike,
    onResolve,
    onDelete,
    onPostUpdated: _onPostUpdated,
    onCommentAdded,
    onCommentDeleted,
}: PostCardProps) {
    const [showComments, setShowComments] = useState(false);
    const navigate = useNavigate();
    const toast = useToast();
    const [comments, setComments] = useState<CommentItem[]>([]);
    const [loadingComments, setLoadingComments] = useState(false);

    const [showMenu, setShowMenu] = useState(false);
    const [copied, setCopied] = useState(false);
    const [bookmarked, setBookmarked] = useState(() => {
        const saved = readStorageJson<number[]>('bookmarkedPosts', []);
        return Array.isArray(saved) && saved.includes(post.id);
    });

    const toggleBookmark = () => {
        const saved = readStorageJson<number[]>('bookmarkedPosts', []);
        const list = Array.isArray(saved) ? saved : [];
        const next = bookmarked ? list.filter((id) => id !== post.id) : [...list, post.id];
        localStorage.setItem('bookmarkedPosts', JSON.stringify(next));
        if (!bookmarked) {
            api.post(`/posts/${post.id}/bookmark`).catch(() => {});
        }
        setBookmarked(!bookmarked);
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

    return (
        <article
            onClick={() => navigate(getItemSharePath(post), { state: { post } })}
            className={`py-2.5 px-2 sm:px-3 border-b border-slate-100 dark:border-slate-800/80 flex items-start gap-3 cursor-pointer ${
                lfStyle ? `${lfStyle.surface} rounded-xl mb-1.5 border-b-0` : ''
            }`}
        >
            <div className="flex flex-col items-center shrink-0">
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
                {(post.threadCount ?? 0) > 1 && (
                    <div className="w-[2px] h-5 rounded-full bg-neutral-200 dark:bg-neutral-700/80 mt-1.5" />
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

                    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowMenu((v) => !v);
                            }}
                            aria-label="Post actions"
                            className="w-6 h-5 -mr-1 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                        >
                            <MenuDotsLinearIcon className="w-4 h-4 rotate-90" />
                        </button>
                        {showMenu && (
                            <div className="absolute right-0 top-8 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
                                {post.isAuthor ? (
                                    <>
                                        {post.category === 'LOST_AND_FOUND' && post.lostFoundStatus !== 'RESOLVED' && onResolve && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowMenu(false);
                                                    onResolve('RESOLVED');
                                                }}
                                                className="w-full text-left px-3.5 py-2 text-emerald-600 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                            >
                                                Mark as Resolved
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setShowMenu(false);
                                                onDelete();
                                            }}
                                            className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                        >
                                            Delete
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowMenu(false);
                                            const reason = window.prompt('Why are you reporting this post?');
                                            if (reason && reason.trim()) {
                                                toast.info('Post reported. Thank you for helping keep Utkal Campus safe.');
                                            }
                                        }}
                                        className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                    >
                                        Report post
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div>
                {lfDetails && lfStyle ? (
                    <div className="mt-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${lfStyle.badge}`}>
                                <lfStyle.Icon className="w-3.5 h-3.5 shrink-0" />
                                <span>{lfStyle.label}</span>
                            </span>
                            {post.isAuthor && onResolve && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onResolve(lfDetails.statusKey === 'RESOLVED' ? lfDetails.reopenStatus : 'RESOLVED');
                                    }}
                                    className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 px-2 py-0.5 rounded-full bg-white/70 dark:bg-slate-900/60 transition"
                                >
                                    {lfDetails.statusKey === 'RESOLVED' ? 'Reopen' : 'Mark resolved'}
                                </button>
                            )}
                        </div>
                        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                            {lfDetails.itemName}
                        </h3>
                        {lfDetails.location && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 min-w-0">
                                <MapPointLinearIcon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{lfDetails.location}</span>
                            </div>
                        )}
                        {lfDetails.messageBody && (
                            <div className="line-clamp-3">
                                {renderSafeMarkdown(lfDetails.messageBody, 'text-slate-700 dark:text-slate-300')}
                            </div>
                        )}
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
                    {(post.threadCount ?? 0) > 1 && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/posts/${post.id}`, { state: { post } });
                            }}
                            className="mt-1.5 block text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                            Show this thread ({post.threadCount})
                        </button>
                    )}
                    {post.imageUrl && (() => {
                        const mediaUrl = post.imageUrl.replace(/^https?:\/\/localhost:8080/, '');
                        const isPdfOrDoc = /\.(pdf|docx?|pptx?|txt)$/i.test(mediaUrl);
                        return isPdfOrDoc ? (
                            <a
                                href={mediaUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-3 flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition text-xs font-medium text-indigo-600 dark:text-indigo-400"
                            >
                                <span>Attached Document</span>
                                <span>Open ↗</span>
                            </a>
                        ) : (
                            <img
                                src={mediaUrl}
                                alt={post.title}
                                className="mt-3 max-h-80 w-auto rounded-2xl border border-slate-200 dark:border-slate-800 object-cover"
                            />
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
                            navigate(`/posts/${post.id}/reply`, { state: { post } });
                        }}
                        className="min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                    >
                        <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
                        <span>{post.commentCount}</span>
                    </button>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onToggleLike();
                        }}
                        className={`min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 transition ${
                            post.likedByCurrentUser
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                        }`}
                    >
                        {post.likedByCurrentUser ? (
                            <HeartBoldIcon className="w-4 h-4" />
                        ) : (
                            <HeartLinearIcon className="w-4 h-4" />
                        )}
                        <span>{post.likeCount}</span>
                    </button>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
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
                            <BookmarkLinearIcon className="w-4 h-4" />
                        )}
                        <span>{(post.bookmarkCount || 0) + (bookmarked ? 1 : 0)}</span>
                    </button>

                    <button
                        type="button"
                        onClick={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const url = getItemShareUrl(post);
                            if (navigator.share) {
                                try {
                                    await navigator.share({ title: post.title, text: post.content, url });
                                } catch {
                                }
                            } else if (navigator.clipboard) {
                                await navigator.clipboard.writeText(url);
                                toast.success('Link copied');
                            }
                        }}
                        aria-label="Share"
                        className="min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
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
        </article>
    );
}
