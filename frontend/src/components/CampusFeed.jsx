import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ConfirmModal from './ConfirmModal';
import api from '../api/axios';
import PostCard from './PostCard';
import { PostListSkeleton } from './Skeletons';

export default function CampusFeed({ searchQuery = '', categoryFilter = null }) {
    const navigate = useNavigate();
    const [visibility, setVisibility] = useState('GLOBAL');
    const [category, setCategory] = useState('');

    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Composer state
    const [showComposer, setShowComposer] = useState(false);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [postCategory, setPostCategory] = useState('ANNOUNCEMENT');
    const [postVisibility, setPostVisibility] = useState('GLOBAL');
    const [anonymous, setAnonymous] = useState(false);
    const [imageFile, setImageFile] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const fetchPosts = async () => {
        setLoading(true);
        setError('');
        try {
            const params = {
                visibility,
                category: categoryFilter === 'LOST_AND_FOUND' ? 'LOST_AND_FOUND' : 'QUESTION',
                search: searchQuery,
            };
            const { data } = await api.get('/posts', { params });
            setPosts(data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load feed.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => fetchPosts(), 250);
        return () => clearTimeout(timer);
    }, [visibility, category, searchQuery]);

    const handleCreatePost = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setError('');
        try {
            const formData = new FormData();
            formData.append('title', title);
            formData.append('content', content);
            formData.append('category', postCategory);
            formData.append('visibility', postVisibility);
            formData.append('anonymous', anonymous);
            if (imageFile) {
                formData.append('image', imageFile);
            }

            await api.post('/posts', formData);
            setTitle('');
            setContent('');
            setAnonymous(false);
            setImageFile(null);
            setShowComposer(false);
            if (visibility !== postVisibility) {
                setVisibility(postVisibility);
            } else {
                fetchPosts();
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Could not create post.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleLike = async (postId) => {
        try {
            const { data } = await api.post(`/posts/${postId}/like`);
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === postId
                        ? { ...p, likedByCurrentUser: data.liked, likeCount: data.likeCount }
                        : p
                )
            );
        } catch {
            // Ignore transient errors
        }
    };

    const handleResolve = async (postId) => {
        try {
            const { data } = await api.patch(`/posts/${postId}/resolve`);
            setPosts((prev) => prev.map((p) => (p.id === postId ? data : p)));
        } catch (err) {
            alert(err.response?.data?.message || 'Could not mark as resolved.');
        }
    };

    const [pendingDeletePostId, setPendingDeletePostId] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [visibleCount, setVisibleCount] = useState(20);
    const sentinelRef = useRef(null);

    useEffect(() => {
        setVisibleCount(20);
    }, [categoryFilter, searchQuery]);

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
    }, [posts.length, categoryFilter, searchQuery]);

    const handleDelete = (postId) => {
        setPendingDeletePostId(postId);
    };

    const confirmDelete = async () => {
        if (!pendingDeletePostId) return;
        setDeleting(true);
        try {
            await api.delete(`/posts/${pendingDeletePostId}`);
            setPosts((prev) => prev.filter((p) => p.id !== pendingDeletePostId));
            setPendingDeletePostId(null);
        } catch (err) {
            setError(err.response?.data?.message || 'Could not delete post.');
            setPendingDeletePostId(null);
        } finally {
            setDeleting(false);
        }
    };
    return (
        <div className="space-y-6">
            {error && (
                <div className="p-3 text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg">
                    {error}
                </div>
            )}

            {/* Post List */}
            {loading ? (
                <PostListSkeleton count={4} />
            ) : posts.filter((p) => {
                if (categoryFilter === 'LOST_AND_FOUND') {
                    if (p.category !== 'LOST_AND_FOUND') return false;
                } else if (p.category === 'ANNOUNCEMENT' || p.category === 'LOST_AND_FOUND') {
                    return false;
                }
                const q = searchQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                    (p.title || '').toLowerCase().includes(q) ||
                    (p.content || '').toLowerCase().includes(q) ||
                    (p.authorName || '').toLowerCase().includes(q)
                );
            }).length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    No posts found matching your filters.
                </div>
            ) : (
                <div className="space-y-4">
                    {posts
                        .filter((p) => {
                            if (categoryFilter === 'LOST_AND_FOUND') {
                                if (p.category !== 'LOST_AND_FOUND') return false;
                            } else if (p.category === 'ANNOUNCEMENT' || p.category === 'LOST_AND_FOUND') {
                                return false;
                            }
                            const q = searchQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                                (p.title || '').toLowerCase().includes(q) ||
                                (p.content || '').toLowerCase().includes(q) ||
                                (p.authorName || '').toLowerCase().includes(q)
                            );
                        })
                        .slice(0, visibleCount)
                        .map((post) => (
                        <PostCard
                            key={post.id}
                            post={post}
                            onToggleLike={() => handleToggleLike(post.id)}
                            onResolve={() => handleResolve(post.id)}
                            onDelete={() => handleDelete(post.id)}
                            onPostUpdated={(updated) =>
                                setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                            }
                            onCommentAdded={() =>
                                setPosts((prev) =>
                                    prev.map((p) =>
                                        p.id === post.id ? { ...p, commentCount: p.commentCount + 1 } : p
                                    )
                                )
                            }
                            onCommentDeleted={() =>
                                setPosts((prev) =>
                                    prev.map((p) =>
                                        p.id === post.id
                                            ? { ...p, commentCount: Math.max(0, p.commentCount - 1) }
                                            : p
                                    )
                                )
                            }
                        />
                    ))}
                    <div ref={sentinelRef} className="h-4" aria-hidden="true" />
                </div>
            )}
            <ConfirmModal
                isOpen={Boolean(pendingDeletePostId)}
                title="Delete this post?"
                message="This action cannot be undone."
                cancelLabel="Keep post"
                confirmLabel="Delete post"
                destructive
                loading={deleting}
                onCancel={() => setPendingDeletePostId(null)}
                onConfirm={confirmDelete}
            />
        </div>
    );
}

