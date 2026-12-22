import { useEffect, useState } from 'react';
import api from '../api/axios';
import PostCard from './PostCard';
import ResourceCard from './ResourceCard';
import { PostListSkeleton, ResourcesSkeleton } from './Skeletons';

const EXPLORE_TABS = [
    { label: 'For You', value: 'FOR_YOU', category: '' },
    { label: 'Trending', value: 'TRENDING', category: '' },
    { label: 'Announcements', value: 'ANNOUNCEMENT', category: 'ANNOUNCEMENT' },
    { label: 'Questions', value: 'QUESTION', category: 'QUESTION' },
    { label: 'Lost & Found', value: 'LOST_AND_FOUND', category: 'LOST_AND_FOUND' },
    { label: 'Resources', value: 'RESOURCES', category: '' },
];

export default function SearchPage() {
    const [query, setQuery] = useState('');
    const [activeTab, setActiveTab] = useState('FOR_YOU');
    const [visibility, setVisibility] = useState('GLOBAL');
    const [posts, setPosts] = useState([]);
    const [resources, setResources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const currentTab = EXPLORE_TABS.find((t) => t.value === activeTab) || EXPLORE_TABS[0];

    const fetchResults = async () => {
        setLoading(true);
        setError('');
        try {
            const q = query.trim();
            if (activeTab === 'RESOURCES') {
                const { data } = await api.get('/resources', { params: q ? { search: q } : {} });
                setResources(data);
                setPosts([]);
            } else {
                const params = { visibility };
                if (currentTab.category) params.category = currentTab.category;
                if (q) params.search = q;

                const postsReq = api.get('/posts', { params });
                const resReq =
                    activeTab === 'FOR_YOU' && q
                        ? api.get('/resources', { params: { search: q } })
                        : Promise.resolve({ data: [] });

                const [{ data }, { data: resData }] = await Promise.all([postsReq, resReq]);
                const sorted =
                    activeTab === 'TRENDING'
                        ? [...data].sort((a, b) => (b.likeCount + b.commentCount) - (a.likeCount + a.commentCount))
                        : data;
                setPosts(sorted);
                setResources(resData);
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load search results.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => fetchResults(), 250);
        return () => clearTimeout(timer);
    }, [query, activeTab, visibility]);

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
        <div className="space-y-4">
            {/* Top Search Bar + Filters (no boxy card) */}
            <div className="space-y-3">
                <div className="relative flex items-center">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
                    >
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.3-4.3" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search Utkal Campus..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="w-full pl-10 pr-9 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            aria-label="Clear search"
                            className="absolute right-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
                        >
                            ✕
                        </button>
                    )}
                </div>

                {/* Filters just like Home Page */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {EXPLORE_TABS.map((tab) => (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => setActiveTab(tab.value)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition ${
                                activeTab === tab.value
                                    ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Results */}
            {error && (
                <div className="p-4 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 text-sm rounded-xl">
                    {error}
                </div>
            )}

            {loading ? (
                activeTab === 'RESOURCES' ? <ResourcesSkeleton count={5} /> : <PostListSkeleton count={4} />
            ) : posts.length === 0 && resources.length === 0 ? (
                <div className="text-center py-12 text-slate-500 dark:text-slate-400 text-sm">
                    No matching results found.
                </div>
            ) : (
                <div className="space-y-4">
                    {resources.length > 0 && (
                        <div className="space-y-1">
                            {activeTab !== 'RESOURCES' && (
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2">
                                    Academic Resources
                                </h3>
                            )}
                            {resources.map((doc) => (
                                <ResourceCard
                                    key={`res-${doc.id}`}
                                    doc={doc}
                                    onDelete={async () => {
                                        if (!window.confirm('Delete this document?')) return;
                                        await api.delete(`/resources/${doc.id}`);
                                        setResources((prev) => prev.filter((r) => r.id !== doc.id));
                                    }}
                                />
                            ))}
                        </div>
                    )}
                    {posts.map((post) => (
                        <PostCard
                            key={post.id}
                            post={post}
                            onToggleLike={handleToggleLike}
                            onResolve={handleResolve}
                            onDelete={handleDelete}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
