import type { FormEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from "@/lib/navigation";
import ConfirmModal from './ConfirmModal';
import api from "@/lib/apiClient";
import { uploadFileDirectly } from '@/lib/directUpload';
import type { PostItem } from '@/types/campus';
import PostCard from './PostCard';
import { PostListSkeleton } from './Skeletons';
import NewItemsPill from './NewItemsPill';
import { getFeedCache, setFeedCache } from '../utils/feedCache';
import { useToast } from '../context/ToastContext';
import { compressForUpload } from '../utils/compressUpload';
import { getApiErrorMessage } from '../utils/errorCatalog';

interface CampusFeedProps {
    searchQuery?: string;
    categoryFilter?: string | null;
}

export default function CampusFeed({ searchQuery = '', categoryFilter = null }: CampusFeedProps) {
    const navigate = useNavigate();
    const toast = useToast();
    const [visibility, setVisibility] = useState('GLOBAL');
    const [category] = useState('');
    const cacheKey = `${
        categoryFilter === 'LOST_AND_FOUND'
            ? 'lost-found'
            : categoryFilter === 'ANNOUNCEMENT'
              ? 'announcements'
              : 'posts'
    }:${visibility}`;
    const initialCached = getFeedCache(cacheKey) as { items?: PostItem[] } | null;

    const [posts, setPosts] = useState<PostItem[]>(() => initialCached?.items || []);
    const [bufferedPosts, setBufferedPosts] = useState<PostItem[]>([]);
    const [loading, setLoading] = useState(() => !initialCached?.items);
    const postsRef = useRef<PostItem[]>(posts);
    postsRef.current = posts;

    const [showComposer, setShowComposer] = useState(false);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [postCategory, setPostCategory] = useState('ANNOUNCEMENT');
    const [postVisibility, setPostVisibility] = useState('GLOBAL');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const fetchPosts = useCallback(async ({ background = false } = {}) => {
        const cached = getFeedCache(cacheKey) as { items?: PostItem[] } | null;
        if (!background && !cached?.items) {
            setLoading(true);
        }
        try {
            const params =
                categoryFilter === 'LOST_AND_FOUND' || categoryFilter === 'ANNOUNCEMENT'
                    ? { category: categoryFilter }
                    : undefined;
            const { data } = await api.get<PostItem[]>('/posts', params ? { params } : undefined);
            const list = Array.isArray(data) ? data : [];
            const current = postsRef.current;

            if (background && current.length > 0) {
                const existingIds = new Set(current.map((p) => p.id));
                const newer = list.filter((p) => !existingIds.has(p.id));
                if (newer.length > 0) {
                    setBufferedPosts((prev) => {
                        const prevIds = new Set(prev.map((p) => p.id));
                        return [...newer.filter((p) => !prevIds.has(p.id)), ...prev];
                    });
                }
            } else {
                setPosts(list);
                setFeedCache(cacheKey, { items: list });
                setBufferedPosts([]);
            }
        } catch {
        } finally {
            setLoading(false);
        }
    }, [cacheKey, categoryFilter]);

    useEffect(() => {
        const cached = getFeedCache(cacheKey) as { items?: PostItem[]; updatedAt?: number } | null;
        if (cached?.items) {
            setPosts(cached.items);
            setLoading(false);
            setBufferedPosts([]);
            const ageMs = Date.now() - (cached.updatedAt ?? 0);
            if (ageMs > 60_000) {
                fetchPosts({ background: true });
            }
        } else {
            setPosts([]);
            setBufferedPosts([]);
            fetchPosts({ background: false });
        }
    }, [cacheKey, fetchPosts]);

    useEffect(() => {
        const timer = setInterval(() => {
            if (document.visibilityState === 'visible') {
                fetchPosts({ background: true });
            }
        }, 120_000);
        return () => clearInterval(timer);
    }, [cacheKey, fetchPosts]);

    const applyBufferedPosts = () => {
        if (bufferedPosts.length === 0) return;
        const existingIds = new Set(posts.map((p) => p.id));
        const merged = [...bufferedPosts.filter((p) => !existingIds.has(p.id)), ...posts];
        setPosts(merged);
        setFeedCache(cacheKey, { items: merged });
        setBufferedPosts([]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCreatePost = async (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const uploadTokens: string[] = [];
            if (imageFile) {
                const preparedImage = await compressForUpload(imageFile);
                const uploaded = await uploadFileDirectly({
                    purpose: 'post-image',
                    file: preparedImage,
                });
                uploadTokens.push(uploaded.uploadToken);
            }

            await api.post('/posts', {
                title,
                content,
                category: postCategory,
                visibility: postVisibility,
                uploadTokens,
            });
            setTitle('');
            setContent('');
            setImageFile(null);
            setShowComposer(false);
            if (visibility !== postVisibility) {
                setVisibility(postVisibility);
            } else {
                fetchPosts();
            }
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, "Couldn't create post."));
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleLike = async (postId: number) => {
        try {
            const { data } = await api.post<{ liked: boolean; likeCount: number }>(`/posts/${postId}/like`);
            setPosts((prev) =>
                prev.map((p) =>
                    p.id === postId
                        ? { ...p, likedByCurrentUser: data.liked, likeCount: data.likeCount }
                        : p
                )
            );
        } catch {
        }
    };

    const handleResolve = async (postId: number) => {
        try {
            const { data } = await api.patch<PostItem>(`/posts/${postId}/resolve`, { status: 'RESOLVED' });
            setPosts((prev) => {
                const updated = prev.map((p) => (p.id === postId ? data : p));
                setFeedCache(cacheKey, { items: updated });
                return updated;
            });
            toast.success('Marked as resolved.');
        } catch (err: unknown) {
            const safeMsg = (err as { safeError?: { message?: string } })?.safeError?.message;
            toast.error(safeMsg || getApiErrorMessage(err, "Couldn't update status."));
        }
    };

    const [pendingDeletePostId, setPendingDeletePostId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [visibleCount, setVisibleCount] = useState(20);
    const sentinelRef = useRef<HTMLDivElement | null>(null);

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

    const handleDelete = (postId: number) => {
        setPendingDeletePostId(postId);
    };

    const confirmDelete = async () => {
        if (!pendingDeletePostId) return;
        setDeleting(true);
        try {
            await api.delete(`/posts/${pendingDeletePostId}`);
            setPosts((prev) => prev.filter((p) => p.id !== pendingDeletePostId));
            setPendingDeletePostId(null);
            toast.success('Post deleted.');
        } catch (err: unknown) {
            const msg = getApiErrorMessage(err, 'Could not delete post.');
            toast.error(msg);
            setPendingDeletePostId(null);
        } finally {
            setDeleting(false);
        }
    };
    return (
        <div className="space-y-2">
            <NewItemsPill
                items={bufferedPosts}
                singular={categoryFilter === 'LOST_AND_FOUND' ? 'new item' : 'new post'}
                plural={categoryFilter === 'LOST_AND_FOUND' ? 'new items' : 'new posts'}
                onApply={applyBufferedPosts}
            />
            {loading ? (
                <PostListSkeleton count={4} />
            ) : posts.filter((p) => {
                if (categoryFilter === 'LOST_AND_FOUND' && p.category !== 'LOST_AND_FOUND') {
                    return false;
                }
                if (categoryFilter === 'ANNOUNCEMENT' && p.category !== 'ANNOUNCEMENT') {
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
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 select-none">
                    {categoryFilter === 'ANNOUNCEMENT'
                        ? 'There are no notices.'
                        : categoryFilter === 'LOST_AND_FOUND'
                          ? 'Nothing lost or found here.'
                          : 'Nothing here yet.'}
                </div>
            ) : (
                <div>
                    {posts
                        .filter((p) => {
                            if (categoryFilter === 'LOST_AND_FOUND' && p.category !== 'LOST_AND_FOUND') {
                                return false;
                            }
                            if (categoryFilter === 'ANNOUNCEMENT' && p.category !== 'ANNOUNCEMENT') {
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
                        .map((post, idx, list) => {
                            const nextPost = list[idx + 1];
                            const hideBottomDivider =
                                post.category === 'ANNOUNCEMENT' ||
                                post.category === 'LOST_AND_FOUND' ||
                                nextPost?.category === 'ANNOUNCEMENT' ||
                                nextPost?.category === 'LOST_AND_FOUND';
                            return (
                        <PostCard
                            key={post.id}
                            post={post}
                            hideBottomDivider={hideBottomDivider}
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
                            );
                        })}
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

