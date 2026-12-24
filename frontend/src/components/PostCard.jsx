
import api from '../api/axios';
import { formatRelativeTime } from '../utils/formatTime';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookmarkBoldIcon, BookmarkLinearIcon, ChatRoundDotsLinearIcon, HeartBoldIcon, HeartLinearIcon, MenuDotsLinearIcon, ShareLinearIcon } from '@solar-icons/react';
import ConfirmModal from './ConfirmModal';
import UrlPreviewCard from './UrlPreviewCard';
const BADGE_COLORS = {
    ANNOUNCEMENT: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    QUESTION: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    LOST_AND_FOUND: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
};

function sanitizePostHtml(html) {
    if (!html) return '';
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script, style, iframe, object, embed').forEach((el) => el.remove());
    doc.querySelectorAll('*').forEach((el) => {
        [...el.attributes].forEach((attr) => {
            if (attr.name.startsWith('on') || attr.value.trim().toLowerCase().startsWith('javascript:')) {
                el.removeAttribute(attr.name);
            }
        });
    });
    return doc.body.innerHTML;
}


export default function PostCard({
                                     post,
                                     onToggleLike,
                                     onResolve,
                                     onDelete,
                                     onPostUpdated,
                                     onCommentAdded,
                                     onCommentDeleted,
                                 }) {
    const [showComments, setShowComments] = useState(false);
    const navigate = useNavigate();
    const [comments, setComments] = useState([]);
    const [loadingComments, setLoadingComments] = useState(false);

    const [editing, setEditing] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [copied, setCopied] = useState(false);
    const [bookmarked, setBookmarked] = useState(() => {
        const saved = JSON.parse(localStorage.getItem('bookmarkedPosts') || '[]');
        return saved.includes(post.id);
    });
    const editEditorRef = useRef(null);
    const [removeAttachment, setRemoveAttachment] = useState(false);

    const [activeFormats, setActiveFormats] = useState({
        h1: false,
        h2: false,
        bold: false,
        italic: false,
        list: false,
    });

    const updateActiveFormats = () => {
        const block = (document.queryCommandValue('formatBlock') || '').toLowerCase();
        setActiveFormats({
            h1: block === 'h2',
            h2: block === 'h3',
            bold: document.queryCommandState('bold'),
            italic: document.queryCommandState('italic'),
            list: document.queryCommandState('insertUnorderedList'),
        });
    };

    const applyEditFormat = (cmd, val = null) => {
        if (cmd === 'formatBlock') {
            const current = (document.queryCommandValue('formatBlock') || '').toLowerCase();
            document.execCommand('formatBlock', false, current === val.toLowerCase() ? 'P' : val);
        } else {
            document.execCommand(cmd, false, val);
        }
        editEditorRef.current?.focus();
        updateActiveFormats();
    };

    const fmtBtnClass = (isActive) =>
        `px-2 py-1 text-xs rounded transition ${
            isActive
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`;


    const toggleBookmark = () => {
        const saved = JSON.parse(localStorage.getItem('bookmarkedPosts') || '[]');
        const next = bookmarked ? saved.filter((id) => id !== post.id) : [...saved, post.id];
        localStorage.setItem('bookmarkedPosts', JSON.stringify(next));
        if (!bookmarked) {
            api.post(`/posts/${post.id}/bookmark`).catch(() => {});
        }
        setBookmarked(!bookmarked);
    };
    const [editTitle, setEditTitle] = useState(post.title);
    const [editContent, setEditContent] = useState(post.content);
    const [savingEdit, setSavingEdit] = useState(false);

    const [replyText, setReplyText] = useState('');
    const [replyingTo, setReplyingTo] = useState(null);

    const loadComments = async () => {
        setLoadingComments(true);
        try {
            const { data } = await api.get(`/posts/${post.id}/comments`);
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

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        const rawHtml = editEditorRef.current?.innerHTML || editContent;
        const plainText = (editEditorRef.current?.innerText || '').trim();
        if (!plainText) return;

        const updatedTitle = plainText.split('\n')[0].slice(0, 120) || post.title;
        setSavingEdit(true);
        try {
            const { data } = await api.put(`/posts/${post.id}`, {
                title: updatedTitle,
                content: rawHtml,
                removeAttachment,
            });
            if (onPostUpdated) onPostUpdated(data);
            setEditing(false);
            setRemoveAttachment(false);
        } finally {
            setSavingEdit(false);
        }
    };


    const handleSendComment = async (e) => {
        e.preventDefault();
        if (!replyText.trim()) return;
        await api.post(`/posts/${post.id}/comments`, {
            content: replyText,
            parentCommentId: replyingTo ? replyingTo.id : null,
        });
        setReplyText('');
        setReplyingTo(null);
        onCommentAdded();
        loadComments();
    };

    const [pendingDeleteCommentId, setPendingDeleteCommentId] = useState(null);
    const [deletingComment, setDeletingComment] = useState(false);

    const handleDeleteComment = (commentId) => {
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

    const authorInitial = (post.authorName || 'S').charAt(0).toUpperCase();

    return (
        <article
            onClick={() => navigate(`/posts/${post.id}`, { state: { post } })}
            className="py-3 px-2 sm:px-3 border-b border-slate-100 dark:border-slate-800/80 flex gap-2.5 cursor-pointer"
        >
            {/* Left Avatar */}
            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (post.authorUsername) navigate(`/@${encodeURIComponent(post.authorUsername)}`);
                    else if (post.authorId) navigate(`/profile/${post.authorId}`);
                }}
                aria-label={`View ${post.authorName || 'Student'}'s profile`}
                className="w-9 h-9 rounded-full overflow-hidden bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0 hover:opacity-85 transition"
            >
                {post.authorAvatarUrl ? (
                    <img
                        src={post.authorAvatarUrl}
                        alt={post.authorName || 'Student'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                    />
                ) : (
                    authorInitial
                )}
            </button>

            {/* Right Content Column */}
            <div className="flex-1 min-w-0 space-y-1.5">
                {/* Author + Time + Overflow Menu */}
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 text-sm">
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (post.authorUsername) navigate(`/@${encodeURIComponent(post.authorUsername)}`);
                    else if (post.authorId) navigate(`/profile/${post.authorId}`);
                            }}
                            className="font-bold text-slate-900 dark:text-slate-100 truncate hover:underline text-left"
                        >
                            {post.authorName || 'Student'}
                        </button>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatRelativeTime(post.createdAt)}
                        </span>
                    </div>

                    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowMenu((v) => !v);
                            }}
                            aria-label="Post actions"
                            className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            <MenuDotsLinearIcon className="w-4 h-4 rotate-90" />
                        </button>
                        {showMenu && (
                            <div className="absolute right-0 top-8 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
                                {post.isAuthor ? (
                                    <>
                                        {post.category === 'LOST_AND_FOUND' && post.lostFoundStatus === 'PENDING' && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowMenu(false);
                                                    onResolve();
                                                }}
                                                className="w-full text-left px-3.5 py-2 text-emerald-600 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                            >
                                                Mark as Resolved
                                            </button>
                                        )}
                                        {!editing && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowMenu(false);
                                                    setEditTitle(post.title);
                                                    setEditContent(post.content);
                                                    setEditing(true);
                                                }}
                                                className="w-full text-left px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                                            >
                                                Edit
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
                                                alert('Post reported. Thank you for helping keep Utkal Campus safe.');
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

                {editing ? (
                    <form onSubmit={handleSaveEdit} className="space-y-2.5">
                        {/* Rich Text Toolbar */}
                        <div className="flex flex-wrap items-center gap-1 pb-1.5 border-b border-slate-200 dark:border-slate-800">
                            <button type="button" onClick={() => applyEditFormat('formatBlock', 'H2')} className={`${fmtBtnClass(activeFormats.h1)} font-bold`}>H1</button>
                            <button type="button" onClick={() => applyEditFormat('formatBlock', 'H3')} className={`${fmtBtnClass(activeFormats.h2)} font-semibold`}>H2</button>
                            <button type="button" onClick={() => applyEditFormat('bold')} className={`${fmtBtnClass(activeFormats.bold)} font-bold`}>B</button>
                            <button type="button" onClick={() => applyEditFormat('italic')} className={`${fmtBtnClass(activeFormats.italic)} italic`}>I</button>
                            <button type="button" onClick={() => applyEditFormat('insertUnorderedList')} className={fmtBtnClass(activeFormats.list)}>• List</button>
                        </div>

                        <div
                            ref={editEditorRef}
                            contentEditable
                            suppressContentEditableWarning
                            onKeyUp={updateActiveFormats}
                            onMouseUp={updateActiveFormats}
                            dangerouslySetInnerHTML={{ __html: sanitizePostHtml(post.content) }}
                            className="min-h-[110px] w-full px-3 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
                        />
                        {/* Existing Attachment Removal Option */}
                        {post.imageUrl && (
                            <div className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs">
              <span className={removeAttachment ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}>
                {removeAttachment ? 'Attachment will be removed' : 'Current attachment included'}
              </span>
                                <button
                                    type="button"
                                    onClick={() => setRemoveAttachment((prev) => !prev)}
                                    className="font-medium text-rose-600 dark:text-rose-400 hover:underline"
                                >
                                    {removeAttachment ? 'Undo' : 'Remove file'}
                                </button>
                            </div>
                        )}

                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={savingEdit}
                                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg"
                            >
                                {savingEdit ? 'Saving...' : 'Save'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setEditing(false);
                                    setRemoveAttachment(false);
                                }}
                                className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                ) : (
                    <div>
                        <div
                            dangerouslySetInnerHTML={{ __html: sanitizePostHtml(post.content) }}
                            className="text-sm text-slate-800 dark:text-slate-200 break-words [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mb-1 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:mb-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1"
                        />
                        <UrlPreviewCard text={post.content} />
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
                )}

                {/* Author Metadata & Like / Reply Buttons */}
            <div
                onClick={(e) => e.stopPropagation()}
                className="pt-1 flex items-center justify-between max-w-sm text-xs text-slate-500 dark:text-slate-400"
            >
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onToggleLike();
                        }}
                        className={`min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 transition ${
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
                            navigate(`/posts/${post.id}/reply`, { state: { post } });
                        }}
                        className="min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                    >
                        <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
                        <span>{post.commentCount}</span>
                    </button>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleBookmark();
                        }}
                        aria-label="Bookmark"
                        className={`min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 transition ${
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
                            const url = `${window.location.origin}/posts/${post.id}`;
                            if (navigator.share) {
                                try {
                                    await navigator.share({ title: post.title, text: post.content, url });
                                } catch {
                                    // User cancelled share
                                }
                            } else if (navigator.clipboard) {
                                await navigator.clipboard.writeText(url);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2000);
                            }
                        }}
                        aria-label="Share"
                        className="min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                    >
                        <ShareLinearIcon className="w-4 h-4" />
                    </button>
            </div>

            {/* Expandable Threaded Replies (disabled on feed cards; handled by PostDetail) */}
            {false && showComments && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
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

                                    {/* Nested Replies */}
                                    {c.replies && c.replies.length > 0 && (
                                        <div className="pl-3 mt-2 border-l-2 border-indigo-300 dark:border-indigo-700 space-y-1.5">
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

                    {/* Add Reply Form */}
                    <form onSubmit={handleSendComment} className="space-y-2">
                        {replyingTo && (
                            <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-950 px-2.5 py-1 rounded text-xs text-indigo-700 dark:text-indigo-300">
                                <span>Replying to <strong>{replyingTo.authorName}</strong></span>
                                <button type="button" onClick={() => setReplyingTo(null)} className="font-bold">
                                    ✕
                                </button>
                            </div>
                        )}
                        <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-xs font-semibold shrink-0">
                                {(JSON.parse(localStorage.getItem('user') || '{}')?.fullName || 'U')
                                    .charAt(0)
                                    .toUpperCase()}
                            </div>
                            <div
                                className={`relative flex-1 flex items-center border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 transition-colors focus-within:border-indigo-400 dark:focus-within:border-indigo-500 ${
                                    replyText.includes('\n') ? 'rounded-2xl' : 'rounded-full'
                                }`}
                            >
                                <textarea
                                    rows={1}
                                    placeholder={
                                        replyingTo
                                            ? `Reply to ${replyingTo.authorName}...`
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
