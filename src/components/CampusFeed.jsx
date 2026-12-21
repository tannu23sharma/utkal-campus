import { useEffect, useState } from 'react';
import api from '../api/axios';
import PostCard from './PostCard';

const CATEGORY_TABS = [
    { label: 'All Posts', value: '' },
    { label: 'Announcements', value: 'ANNOUNCEMENT' },
    { label: 'Questions', value: 'QUESTION' },
    { label: 'Lost & Found', value: 'LOST_AND_FOUND' },
];

export default function CampusFeed() {
    const [visibility, setVisibility] = useState('GLOBAL');
    const [category, setCategory] = useState('');
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Composer state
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
        fetchPosts();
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
            {/* Create Post Form */}
            <form
                onSubmit={handleCreatePost}
                className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                        Create a Campus Post
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        <select
                            value={postCategory}
                            onChange={(e) => setPostCategory(e.target.value)}
                            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        >
                            <option value="ANNOUNCEMENT">Announcement</option>
                            <option value="QUESTION">Question</option>
                            <option value="LOST_AND_FOUND">Lost &amp; Found</option>
                        </select>
                        <select
                            value={postVisibility}
                            onChange={(e) => setPostVisibility(e.target.value)}
                            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        >
                            <option value="GLOBAL">Global Feed (All Utkal)</option>
                            <option value="DEPARTMENT">My Department Only</option>
                        </select>
                    </div>
                </div>

                <input
                    type="text"
                    placeholder="Post title..."
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm"
                />

                <textarea
                    rows={3}
                    placeholder="Share an announcement, ask a question, or describe a lost/found item..."
                    required
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm"
                />

                {postCategory === 'LOST_AND_FOUND' && (
                    <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                            Attach Photo (optional, max 10MB)
                        </label>
                        <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => setImageFile(e.target.files[0] || null)}
                            className="block w-full text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-indigo-50 dark:file:bg-indigo-950 file:text-indigo-700 dark:file:text-indigo-300 hover:file:bg-indigo-100 dark:hover:file:bg-indigo-900"
                        />
                        {imageFile && (
                            <p className="text-xs text-emerald-700 dark:text-emerald-400">
                                Selected: {imageFile.name}
                            </p>
                        )}
                    </div>
                )}

                <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={anonymous}
                            onChange={(e) => setAnonymous(e.target.checked)}
                            className="rounded border-slate-300 dark:border-slate-700 text-indigo-600"
                        />
                        Post anonymously
                    </label>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition"
                    >
                        {submitting ? 'Posting...' : 'Publish Post'}
                    </button>
                </div>
            </form>

            {/* Feed Switcher & Category Tabs */}
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="flex gap-2">
                    <button
                        onClick={() => setVisibility('GLOBAL')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                            visibility === 'GLOBAL'
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                    >
                        Global Feed
                    </button>
                    <button
                        onClick={() => setVisibility('DEPARTMENT')}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                            visibility === 'DEPARTMENT'
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                    >
                        Department Feed
                    </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {CATEGORY_TABS.map((tab) => (
                        <button
                            key={tab.value}
                            onClick={() => setCategory(tab.value)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                                category === tab.value
                                    ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <div className="p-3 text-sm bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-lg">
                    {error}
                </div>
            )}

            {/* Post List */}
            {loading ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
                    Loading campus posts...
                </p>
            ) : posts.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
                    No posts found in this view yet. Be the first to post!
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
                            onCommentAdded={() =>
                                setPosts((prev) =>
                                    prev.map((p) =>
                                        p.id === post.id ? { ...p, commentCount: p.commentCount + 1 } : p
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
