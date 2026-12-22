import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import PostCard from './PostCard';
import { PostListSkeleton } from './Skeletons';

export default function CampusFeed() {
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
            const params = { visibility };
            if (category) params.category = category;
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
    }, [visibility, category]);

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
            if (postCategory === 'LOST_AND_FOUND' && imageFile) {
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

    const handleDelete = async (postId) => {
        if (!window.confirm('Are you sure you want to delete this post?')) return;
        try {
            await api.delete(`/posts/${postId}`);
            setPosts((prev) => prev.filter((p) => p.id !== postId));
        } catch (err) {
            alert(err.response?.data?.message || 'Could not delete post.');
        }
    };
    return (
        <div className="space-y-6">
            {/* Floating Compose Button (Twitter/X style) */}
            <button
                type="button"
                onClick={() => navigate('/compose')}
                aria-label="Create Post"
                title="Create Post"
                className="fixed bottom-20 right-5 sm:bottom-6 sm:right-6 z-20 w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg flex items-center justify-center transition transform hover:scale-105 active:scale-95 cursor-pointer"
            >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
                    <path d="M12 20h9" />
                    <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
                </svg>
            </button>

            {error && (
                <div className="p-3 text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg">
                    {error}
                </div>
            )}

            {/* Post List */}
            {loading ? (
                <PostListSkeleton count={4} />
            ) : posts.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    No posts found matching your filters.
                </div>
            ) : (
                <div className="space-y-4">
                    {posts.map((post) => (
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
                </div>
            )}
        </div>
    );
}

