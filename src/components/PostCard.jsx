import { useState } from 'react';
import api from '../api/axios';

const BADGE_COLORS = {
    ANNOUNCEMENT: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    QUESTION: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    LOST_AND_FOUND: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
};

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
        if (!editTitle.trim() || !editContent.trim()) return;
        setSavingEdit(true);
        try {
            const { data } = await api.put(`/posts/${post.id}`, {
                title: editTitle,
                content: editContent,
            });
            if (onPostUpdated) onPostUpdated(data);
            setEditing(false);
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

    return (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
            {/* Badges & Author Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${BADGE_COLORS[post.category]}`}>
            {post.category.replace('_', ' ')}
          </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {post.visibility === 'DEPARTMENT' ? `${post.department} Dept` : 'Global'}
          </span>
                    {post.category === 'LOST_AND_FOUND' && (
                        <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                post.lostFoundStatus === 'RESOLVED'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            }`}
                        >
              {post.lostFoundStatus}
            </span>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {post.isAuthor &&
                        post.category === 'LOST_AND_FOUND' &&
                        post.lostFoundStatus === 'PENDING' && (
                            <button
                                onClick={onResolve}
                                className="px-3 py-1 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                            >
                                Mark as Resolved
                            </button>
                        )}
                    {post.isAuthor && !editing && (
                        <button
                            onClick={() => {
                                setEditTitle(post.title);
                                setEditContent(post.content);
                                setEditing(true);
                            }}
                            className="px-3 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
                        >
                            Edit
                        </button>
                    )}
                    {post.isAuthor && (
                        <button
                            onClick={onDelete}
                            className="px-3 py-1 text-xs font-medium bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900 rounded-lg"
                        >
                            Delete
                        </button>
                    )}
                </div>
            </div>

            {/* Title & Content OR Inline Edit Form */}
            {editing ? (
                <form onSubmit={handleSaveEdit} className="space-y-2.5">
                    <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm font-semibold"
                    />
                    <textarea
                        rows={3}
                        required
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm"
                    />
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
                            onClick={() => setEditing(false)}
                            className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            ) : (
                <div>
                    <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">{post.title}</h4>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 whitespace-pre-line">{post.content}</p>
                    {post.imageUrl && (
                        <img
                            src={post.imageUrl}
                            alt={post.title}
                            className="mt-3 max-h-80 w-auto rounded-lg border border-slate-200 dark:border-slate-700 object-cover"
                        />
                    )}
                </div>
            )}
            {/* Author Metadata & Like / Reply Buttons */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Posted by <strong className="text-slate-700 dark:text-slate-200">{post.authorName}</strong> •{' '}
            {new Date(post.createdAt).toLocaleString()}
        </span>

                <div className="flex items-center gap-4">
                    <button
                        onClick={onToggleLike}
                        className={`font-medium flex items-center gap-1 ${
                            post.likedByCurrentUser
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                    >
                        {post.likedByCurrentUser ? '♥' : '♡'} {post.likeCount} Likes
                    </button>

                    <button
                        onClick={handleToggleComments}
                        className="font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                    >
                        💬 {post.commentCount} Replies
                    </button>
                </div>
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
    );
}
