import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@/lib/navigation';
import api from '@/lib/apiClient';
import type { PostItem, ResourceItem } from '@/types/campus';
import { formatRelativeTime } from '../utils/formatTime';
import { getFeedCache, setFeedCache } from '../utils/feedCache';

interface SearchResultRow {
  key: string;
  type: string;
  title: string;
  subtitle: string | null;
  snippet: string | null;
  createdAt?: string;
  isPinned: boolean;
  to: string;
  state: unknown;
  score: number;
}

function toPlainText(value: string): string {
  return value
    .replace(/^\s*\[(lost|found)\]\s*/i, '')
    .replace(/\*{1,3}|_{1,3}|~~|`/g, '')
    .replace(/^\s{0,3}(?:#{1,6}|[-*+]|\d+\.)\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export type SearchResultFilter =
  | 'ALL'
  | 'POSTS'
  | 'ANNOUNCEMENTS'
  | 'LOST_AND_FOUND'
  | 'RESOURCES';

export default function UnifiedSearchResults({
  query = '',
  filter = 'ALL',
}: {
  query?: string;
  filter?: SearchResultFilter;
}) {
  const cached = getFeedCache('unified-search-index') as {
    items?: PostItem[];
    docs?: ResourceItem[];
  } | null;
  const [posts, setPosts] = useState<PostItem[]>(() => cached?.items || []);
  const [resources, setResources] = useState<ResourceItem[]>(
    () => cached?.docs || []
  );
  const [loading, setLoading] = useState(() => !cached);
  const restoredScrollRef = useRef<string | null>(null);
  const scrollKey = `scroll:unified-search:${filter}:${(query || '').trim().toLowerCase()}`;

  useEffect(() => {
    let cancelled = false;
    const existing = getFeedCache('unified-search-index') as {
      items?: PostItem[];
      docs?: ResourceItem[];
    } | null;
    if (existing) {
      setPosts(existing.items || []);
      setResources(existing.docs || []);
      setLoading(false);
    } else {
      setLoading(true);
    }
    Promise.all([
      api.get('/posts').catch(() => ({ data: [] })),
      api.get('/resources').catch(() => ({ data: [] })),
    ]).then(([postsRes, resRes]) => {
      if (cancelled) return;
      const pList = Array.isArray(postsRes.data)
        ? postsRes.data
        : postsRes.data?.content || [];
      const rList = Array.isArray(resRes.data)
        ? resRes.data
        : resRes.data?.content || [];
      setPosts(pList);
      setResources(rList);
      setFeedCache('unified-search-index', { items: pList, docs: rList });
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      try {
        sessionStorage.setItem(scrollKey, String(window.scrollY));
      } catch {
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [scrollKey]);

  useEffect(() => {
    if (loading || restoredScrollRef.current === scrollKey) return;
    restoredScrollRef.current = scrollKey;
    try {
      const saved = Number(sessionStorage.getItem(scrollKey) || '0');
      if (Number.isFinite(saved) && saved > 0) {
        requestAnimationFrame(() => window.scrollTo(0, saved));
      }
    } catch {
    }
  }, [loading, scrollKey]);

  const results = useMemo(() => {
    const q = (query || '').trim().toLowerCase();
    if (!q) return [];

    const items: SearchResultRow[] = [];

    if (filter !== 'RESOURCES') {
      posts.forEach((p) => {
        const isAnnouncement = p.category === 'ANNOUNCEMENT';
        const isLostFound = p.category === 'LOST_AND_FOUND';
        if (filter === 'POSTS' && (isAnnouncement || isLostFound)) return;
        if (filter === 'ANNOUNCEMENTS' && !isAnnouncement) return;
        if (filter === 'LOST_AND_FOUND' && !isLostFound) return;
        const title = (p.title || '').toLowerCase();
        const content = (p.content || '').toLowerCase();
        const author = (p.authorName || '').toLowerCase();
        if (
          !title.includes(q) &&
          !content.includes(q) &&
          !author.includes(q)
        ) {
          return;
        }
        const score = title.includes(q) ? 2 : 1;
        const hasHeading = isAnnouncement || isLostFound;
        items.push({
          key: `${isAnnouncement ? 'ann' : isLostFound ? 'lf' : 'post'}-${p.id}`,
          type: isAnnouncement
            ? 'Notice'
            : isLostFound
              ? 'ClaimDesk'
              : 'Post',
          title: toPlainText(hasHeading && p.title ? p.title : p.content),
          subtitle: isAnnouncement ? null : p.authorName,
          snippet: hasHeading && p.title ? toPlainText(p.content) : null,
          createdAt: p.createdAt,
          isPinned: Boolean(p.isPinned),
          to: isAnnouncement ? `/notices/${p.id}` : `/posts/${p.id}`,
          state: isAnnouncement ? { notice: p } : { post: p },
          score,
        });
      });
    }

    if (filter === 'ALL' || filter === 'RESOURCES') {
      resources.forEach((r) => {
      const title = (r.title || '').toLowerCase();
      const subject = (r.subjectName || '').toLowerCase();
      const dept = (r.department || '').toLowerCase();
      const year = (r.academicYear || '').toLowerCase();
      if (
        !title.includes(q) &&
        !subject.includes(q) &&
        !dept.includes(q) &&
        !year.includes(q)
      ) {
        return;
      }
      const deptName = r.department || '';
      const yearName = r.academicYear?.trim() || 'Unspecified Year';
      const subjName = (r.subjectName || '').trim();
      const score = subject.includes(q) || title.includes(q) ? 2 : 1;
      items.push({
        key: `res-${r.id}`,
        type: 'Resource',
        title: r.title || subjName,
        subtitle: `${deptName} · ${yearName}`,
        snippet: r.title && subjName !== r.title ? subjName : null,
        createdAt: r.createdAt,
        isPinned: false,
        to: `/resources/${encodeURIComponent(deptName)}/${encodeURIComponent(
          yearName
        )}/${encodeURIComponent(subjName)}`,
        state: null,
        score,
      });
      });
    }

    return items.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime()
      );
    });
  }, [posts, resources, query, filter]);

  if (loading) {
    return (
      <div className="space-y-3 py-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="py-3 space-y-2 animate-pulse">
            <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        No results for &ldquo;{query}&rdquo;
      </p>
    );
  }

  return (
    <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
      {results.map((item) => (
        <Link
          key={item.key}
          to={item.to}
          state={item.state}
          className="block py-3.5 px-2 space-y-1 hover:bg-slate-100/60 dark:hover:bg-slate-900/50 transition rounded-lg"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-medium uppercase tracking-wider">
                {item.type}
              </span>
              {item.isPinned && (
                <>
                  <span>·</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                    Pinned
                  </span>
                </>
              )}
            </div>
            {item.createdAt && <time>{formatRelativeTime(item.createdAt)}</time>}
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-3">
            {item.title}
          </div>
          {item.snippet && (
            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
              {item.snippet}
            </p>
          )}
          {item.subtitle && (
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {item.subtitle}
            </div>
          )}
        </Link>
      ))}
    </div>
  );
}
