
import api from '../api/axios';
import { formatRelativeTime } from '../utils/formatTime';
import { useRef, useState } from 'react';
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

    const handleDeleteComment = async (commentId) => {
        if (!window.confirm('Delete this comment?')) return;
        await api.delete(`/posts/comments/${commentId}`);
        if (onCommentDeleted) onCommentDeleted();
        loadComments();
    };

    const authorInitial = (post.authorName || 'S').charAt(0).toUpperCase();

    return (
        <article className="py-4 px-2 sm:px-3 border-b border-slate-100 dark:border-slate-800/80 flex gap-3">
            {/* Left Avatar */}
            <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-sm flex items-center justify-center shrink-0">
                {authorInitial}
            </div>

            {/* Right Content Column */}
            <div className="flex-1 min-w-0 space-y-2">
                {/* Author + Time + Overflow Menu */}
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 text-xs">
                        <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                            {post.authorName || 'Student'}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatRelativeTime(post.createdAt)}
                        </span>
                    </div>

                    <div className="relative shrink-0">
                        <button
                            type="button"
                            onClick={() => setShowMenu((v) => !v)}
                            aria-label="Post actions"
                            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            ⋮
                        </button>
                        {showMenu && (
                            <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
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
            <div className="pt-2 flex items-center justify-between max-w-sm text-xs text-slate-500 dark:text-slate-400">
                    <button
                        onClick={onToggleLike}
                        className={`font-medium flex items-center gap-1.5 transition ${
                            post.likedByCurrentUser
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                        }`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={post.likedByCurrentUser ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                        </svg>
                        <span>{post.likeCount}</span>
                    </button>

                    <button
                        onClick={handleToggleComments}
                        className="font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
                        </svg>
                        <span>{post.commentCount}</span>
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
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={bookmarked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                            <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                        </svg>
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
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2000);
                            }
                        }}
                        className="font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                            <circle cx="18" cy="5" r="3" />
                            <circle cx="6" cy="12" r="3" />
                            <circle cx="18" cy="19" r="3" />
                            <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
                            <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
                        </svg>
                    </button>
            </div>

            {/* Expandable Threaded Replies */}
            {showComments && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    {loadingComments ? (
                        <p className="text-xs text-slate-400">Loading replies...</p>
                    ) : comments.length === 0 ? (
                        <p className="text-xs text-slate-400">No replies yet.</p>
                    ) : (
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
                        <div className="flex gap-2">
                            <input
                                type="text"
                                placeholder={replyingTo ? `Reply to ${replyingTo.authorName}...` : 'Write a reply...'}
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                className="flex-1 px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-xs"
                            />
                            <button
                                type="submit"
                                className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700"
                            >
                                Send
                            </button>
                        </div>
                    </form>
                </div>
            )}
            </div>
        </article>
    );
}
