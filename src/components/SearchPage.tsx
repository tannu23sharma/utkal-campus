import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from './ConfirmModal';
import { useToast } from '../context/ToastContext';
import api from '@/lib/apiClient';
import PostCard from './PostCard';
import ResourceCard from './ResourceCard';
import { PostListSkeleton, ResourcesSkeleton } from './Skeletons';
import type { PostItem, ResourceItem } from '@/types/campus';
import { getApiErrorMessage } from '../utils/errorCatalog';

const EXPLORE_TABS = [
  { label: 'For You', value: 'FOR_YOU', category: '' },
  { label: 'Trending', value: 'TRENDING', category: '' },
  { label: 'Announcements', value: 'ANNOUNCEMENT', category: 'ANNOUNCEMENT' },
  { label: 'Questions', value: 'QUESTION', category: 'QUESTION' },
  { label: 'Lost & Found', value: 'LOST_AND_FOUND', category: 'LOST_AND_FOUND' },
  { label: 'Resources', value: 'RESOURCES', category: '' },
];

export default function SearchPage() {
  const toast = useToast();
  const [query] = useState('');
  const [activeTab, setActiveTab] = useState('FOR_YOU');
  const [visibility] = useState('GLOBAL');
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);

  const currentTab =
    EXPLORE_TABS.find((t) => t.value === activeTab) || EXPLORE_TABS[0];

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      const q = query.trim();
      if (activeTab === 'RESOURCES') {
        const { data } = await api.get('/resources', {
          params: q ? { search: q } : {},
        });
        setResources(data);
        setPosts([]);
      } else {
        const params: Record<string, string> = { visibility };
        if (currentTab.category) params.category = currentTab.category;
        if (q) params.search = q;

        const postsReq = api.get('/posts', { params });
        const resReq =
          activeTab === 'FOR_YOU' && q
            ? api.get('/resources', { params: { search: q } })
            : Promise.resolve({ data: [] });

        const [{ data }, { data: resData }] = await Promise.all([
          postsReq,
          resReq,
        ]);
        const sorted =
          activeTab === 'TRENDING'
            ? [...(data as PostItem[])].sort(
                (a, b) =>
                  b.likeCount + b.commentCount - (a.likeCount + a.commentCount)
              )
            : (data as PostItem[]);
        setPosts(sorted);
        setResources(resData as ResourceItem[]);
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Failed to load search results.'));
    } finally {
      setLoading(false);
    }
  }, [query, activeTab, currentTab.category, visibility, toast]);

  useEffect(() => {
    const timer = setTimeout(() => fetchResults(), 250);
    return () => clearTimeout(timer);
  }, [fetchResults]);

  const handleToggleLike = async (postId: number) => {
    try {
      const { data } = await api.post(`/posts/${postId}/like`);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                likedByCurrentUser: data.liked,
                likeCount: data.likeCount,
              }
            : p
        )
      );
    } catch {
    }
  };

  const handleResolve = async (postId: number, nextStatus?: string) => {
    try {
      const { data } = await api.patch(
        `/posts/${postId}/resolve`,
        nextStatus ? { status: nextStatus } : undefined
      );
      setPosts((prev) => prev.map((p) => (p.id === postId ? data : p)));
      toast.success('Marked as resolved.');
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Could not mark as resolved.'));
    }
  };

  const [pendingDelete, setPendingDelete] = useState<{
    type: 'post' | 'resource';
    id: number;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = (postId: number) => {
    setPendingDelete({ type: 'post', id: postId });
  };

  const confirmPendingDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.type === 'post') {
        await api.delete(`/posts/${pendingDelete.id}`);
        setPosts((prev) => prev.filter((p) => p.id !== pendingDelete.id));
        toast.success('Post deleted.');
      } else {
        await api.delete(`/resources/${pendingDelete.id}`);
        setResources((prev) =>
          prev.filter((r) => r.id !== pendingDelete.id)
        );
        toast.success('Document deleted.');
      }
      setPendingDelete(null);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Could not delete item.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3">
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

      {loading ? (
        activeTab === 'RESOURCES' ? (
          <ResourcesSkeleton count={5} />
        ) : (
          <PostListSkeleton count={4} />
        )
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
                  onDelete={() =>
                    setPendingDelete({ type: 'resource', id: doc.id })
                  }
                />
              ))}
            </div>
          )}
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onToggleLike={() => handleToggleLike(post.id)}
              onResolve={(nextStatus) => handleResolve(post.id, nextStatus)}
              onDelete={() => handleDelete(post.id)}
            />
          ))}
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(pendingDelete)}
        title={
          pendingDelete?.type === 'post'
            ? 'Delete this post?'
            : 'Delete this document?'
        }
        message="This action cannot be undone."
        cancelLabel={
          pendingDelete?.type === 'post' ? 'Keep post' : 'Keep document'
        }
        confirmLabel={
          pendingDelete?.type === 'post' ? 'Delete post' : 'Delete document'
        }
        destructive
        loading={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmPendingDelete}
      />
    </div>
  );
}
