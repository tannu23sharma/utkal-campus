import { useSmartBack } from '../utils/useSmartBack';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AltArrowLeftLinearIcon, TrashBinTrashLinearIcon } from '@solar-icons/react';
import api from '../api/axios';
import { formatRelativeTime } from '../utils/formatTime';
import { FloatingInput } from '../components/FloatingField';
import ConfirmModal from '../components/ConfirmModal';
import UrlPreviewCard from '../components/UrlPreviewCard';
import { renderSafeMarkdown } from '../utils/renderSafeMarkdown';
import Attachment from '../components/Attachment';

export default function AnnouncementDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const goBack = useSmartBack('/#announcements');
    const location = useLocation();

    const [notice, setNotice] = useState(location.state?.notice || null);
    const [loading, setLoading] = useState(!location.state?.notice);
    const [error, setError] = useState('');
    const [comments, setComments] = useState([]);
    const [commentText, setCommentText] = useState('');
    const [submittingComment, setSubmittingComment] = useState(false);
    const [pendingDeleteCommentId, setPendingDeleteCommentId] = useState(null);
    const [deletingComment, setDeletingComment] = useState(false);

    const fetchComments = useCallback(async () => {
        try {
            const { data } = await api.get(`/posts/${id}/comments`);
            setComments(Array.isArray(data) ? data : []);
        } catch {
            // Keep existing comments
        }
    }, [id]);

    useEffect(() => {
        fetchComments();
    }, [fetchComments]);

    const handleAddComment = async (e) => {
        e.preventDefault();
        if (!commentText.trim() || submittingComment) return;
        setSubmittingComment(true);
        try {
            await api.post(`/posts/${id}/comments`, { content: commentText.trim() });
            setCommentText('');
            fetchComments();
        } finally {
            setSubmittingComment(false);
        }
    };

    const confirmDeleteComment = async () => {
        if (!pendingDeleteCommentId) return;
        setDeletingComment(true);
        try {
            await api.delete(`/posts/comments/${pendingDeleteCommentId}`);
            setPendingDeleteCommentId(null);
            fetchComments();
        } finally {
            setDeletingComment(false);
        }
    };

    useEffect(() => {
        if (notice) return;
        let cancelled = false;
        setLoading(true);
        setError('');
        api.get('/posts', { params: { category: 'ANNOUNCEMENT' } })
            .then(({ data }) => {
                if (cancelled) return;
                const list = Array.isArray(data) ? data : data?.content || [];
                const found = list.find((item) => String(item.id) === String(id));
                if (found) {
                    setNotice(found);
                } else {
                    setError('Announcement not found.');
                }
            })
            .catch(() => {
                if (!cancelled) setError('Could not load announcement.');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [id, notice]);

    const issuedBy = notice?.meta?.issuedBy || notice?.issuedBy || notice?.department;
    const postedBy = notice?.meta?.postedBy || notice?.postedBy || notice?.authorName;
    const issuedAt = notice?.meta?.issuedAt || notice?.createdAt;
    const category = notice?.meta?.category || 'Announcement';
    const scope = notice?.meta?.scope;
    const isPinned = Boolean(notice?.meta?.isPinned || notice?.isPinned);

    return (
        <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <header className="sticky top-0 z-10 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur">
                <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={goBack}
                        aria-label="Back"
                        className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        <AltArrowLeftLinearIcon className="w-5 h-5" />
                    </button>
                    <h1 className="text-base font-semibold">Announcement</h1>
                </div>
            </header>

            <main className="max-w-2xl mx-auto px-4 py-4">
                {loading ? (
                    <div className="space-y-3 animate-pulse">
                        <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-6 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800 mt-4" />
                        <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                ) : error || !notice ? (
                    <div className="py-8 space-y-3 text-sm text-slate-600 dark:text-slate-400">
                        <p>{error || 'Announcement not found.'}</p>
                        <Link
                            to="/announcements"
                            className="inline-block text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
                        >
                            ← Back to Announcements
                        </Link>
                    </div>
                ) : (
                    <article className="space-y-4">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
                                {category}
                            </span>
                            {scope && (
                                <>
                                    <span>·</span>
                                    <span>{scope}</span>
                                </>
                            )}
                            {issuedAt && (
                                <>
                                    <span>·</span>
                                    <time>{formatRelativeTime(issuedAt)}</time>
                                </>
                            )}
                            {isPinned && (
                                <>
                                    <span>·</span>
                                    <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                        Pinned
                                    </span>
                                </>
                            )}
                        </div>

                        <h2 className="text-xl font-bold leading-snug text-slate-900 dark:text-slate-100">
                            {notice.title}
                        </h2>
                        <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                            {renderSafeMarkdown(notice.content)}
                        </div>
                        <UrlPreviewCard text={notice.content} />
                        <Attachment url={notice.ImageUrl}/>
                        {(issuedBy || postedBy) && (
                            <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                                {issuedBy && (
                                    <div>
                                        <span className="font-medium text-slate-700 dark:text-slate-300">Issued by:</span>{' '}
                                        {issuedBy}
                                    </div>
                                )}
                                {postedBy && (
                                    <div>
                                        <span className="font-medium text-slate-700 dark:text-slate-300">Posted by:</span>{' '}
                                        {notice?.authorId ? (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    navigate(`/profile/${notice.authorId}`);
                                                }}
                                                className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                                            >
                                                {postedBy}
                                            </button>
                                        ) : (
                                            postedBy
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </article>
                )}

                {notice && (
                    <section className="pt-4 space-y-4">
                        <form onSubmit={handleAddComment} className="flex items-center gap-2">
                            <div className="flex-1 min-w-0">
                                <FloatingInput
                                    id="announcement-comment"
                                    label="Write a comment"
                                    type="text"
                                    value={commentText}
                                    onChange={(e) => setCommentText(e.target.value)}
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={!commentText.trim() || submittingComment}
                                className="min-h-[40px] px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold shrink-0 transition"
                            >
                                {submittingComment ? 'Posting...' : 'Post'}
                            </button>
                        </form>

                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                            {comments.map((c) => (
                                <div key={c.id} id={`comment-${c.id}`} className="py-3 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (c.authorUsername) navigate(`/@${encodeURIComponent(c.authorUsername)}`);
                                                    else if (c.authorId) navigate(`/profile/${c.authorId}`);
                                                }}
                                                className="w-7 h-7 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center shrink-0"
                                            >
                                                {c.authorAvatarUrl ? (
                                                    <img src={c.authorAvatarUrl} alt={c.authorName || 'User'} className="w-full h-full object-cover" />
                                                ) : (
                                                    (c.authorName || 'U').charAt(0).toUpperCase()
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (c.authorUsername) navigate(`/@${encodeURIComponent(c.authorUsername)}`);
                                                    else if (c.authorId) navigate(`/profile/${c.authorId}`);
                                                }}
                                                className="text-xs font-semibold truncate hover:underline"
                                            >
                                                {c.authorName}
                                            </button>
                                            <span className="text-slate-400 text-xs shrink-0">·</span>
                                            <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                                                {c.createdAt ? formatRelativeTime(c.createdAt) : ''}
                                            </span>
                                        </div>
                                        {c.isAuthor && (
                                            <button
                                                type="button"
                                                onClick={() => setPendingDeleteCommentId(c.id)}
                                                aria-label="Delete comment"
                                                className="w-8 h-8 rounded-full flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition shrink-0"
                                            >
                                                <TrashBinTrashLinearIcon className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-sm text-slate-700 dark:text-slate-300 pl-9">
                                        {c.content}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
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
