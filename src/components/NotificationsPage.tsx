import { useEffect, useMemo, useState } from 'react';
import {
  BellLinearIcon,
  ChatRoundDotsLinearIcon,
  CheckCircleLinearIcon,
  HeartBoldIcon,
  UserLinearIcon,
} from '@solar-icons/react';
import api from '@/lib/apiClient';
import { useNavigate } from '@/lib/navigation';
import { formatRelativeTime, parseUtcDate } from '../utils/formatTime';
import { NotificationsSkeleton } from './Skeletons';

interface NotificationItem {
  id: number;
  type?: string;
  message?: string;
  postId?: number | null;
  postPublicId?: string | null;
  postCategory?: string | null;
  commentId?: number | null;
  actorCount?: number;
  isRead?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

let cachedNotifications: NotificationItem[] | null = null;

function buildNotificationTarget(n: NotificationItem): string | null {
  const ref = n.postPublicId || (n.postId ? String(n.postId) : null);
  if (!ref) return null;
  const basePath =
    n.postCategory === 'ANNOUNCEMENT'
      ? `/announcements/${ref}`
      : n.postCategory === 'LOST_AND_FOUND'
        ? `/lost-found/${ref}`
        : `/posts/${ref}`;
  if (n.commentId) {
    return `${basePath}?comment=${n.commentId}#comment-${n.commentId}`;
  }
  return basePath;
}

function getNotificationVisual(type: string | undefined) {
  switch (type) {
    case 'POST_LIKE':
    case 'COMMENT_LIKE':
      return {
        bg: 'bg-rose-50 dark:bg-rose-950/50 text-rose-500 dark:text-rose-400',
        Icon: HeartBoldIcon,
      };
    case 'COMMENT':
    case 'REPLY':
      return {
        bg: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400',
        Icon: ChatRoundDotsLinearIcon,
      };
    case 'MENTION':
      return {
        bg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
        Icon: UserLinearIcon,
      };
    default:
      return {
        bg: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400',
        Icon: BellLinearIcon,
      };
  }
}

function isToday(iso: string | undefined): boolean {
  if (!iso) return false;
  const parsed = parseUtcDate(iso);
  if (!parsed) return false;
  const now = new Date();
  return (
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate()
  );
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    () => cachedNotifications || []
  );
  const [loading, setLoading] = useState(() => cachedNotifications === null);
  const [error, setError] = useState('');

  const fetchNotifications = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/notifications');
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.notifications)
          ? data.notifications
          : [];
      cachedNotifications = list;
      setNotifications(list);
    } catch {
      if (!cachedNotifications) {
        setError("Couldn't load notifications.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications(cachedNotifications !== null);
  }, []);

  const handleMarkAllRead = async () => {
    const prev = notifications;
    const next = notifications.map((n) => ({ ...n, isRead: true }));
    setNotifications(next);
    cachedNotifications = next;
    try {
      await api.patch('/notifications/read-all');
    } catch {
      setNotifications(prev);
      cachedNotifications = prev;
    }
  };

  const handleOpen = (n: NotificationItem) => {
    if (!n.isRead) {
      const next = notifications.map((item) =>
        item.id === n.id ? { ...item, isRead: true } : item
      );
      setNotifications(next);
      cachedNotifications = next;
      api.patch(`/notifications/${n.id}`).catch(() => {});
    }
    const target = buildNotificationTarget(n);
    if (target) {
      navigate(target);
    }
  };

  const safeNotifications = useMemo(
    () => (Array.isArray(notifications) ? notifications.filter(Boolean) : []),
    [notifications]
  );

  const unreadCount = useMemo(
    () => safeNotifications.filter((n) => !n.isRead).length,
    [safeNotifications]
  );

  const groups = useMemo(() => {
    const today: NotificationItem[] = [];
    const earlier: NotificationItem[] = [];
    for (const item of safeNotifications) {
      if (isToday(item.updatedAt || item.createdAt)) {
        today.push(item);
      } else {
        earlier.push(item);
      }
    }
    const sections: { label: string; items: NotificationItem[] }[] = [];
    if (today.length > 0) sections.push({ label: 'Today', items: today });
    if (earlier.length > 0) sections.push({ label: 'Earlier', items: earlier });
    return sections;
  }, [safeNotifications]);

  return (
    <div className="space-y-5 select-none">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Notifications
          </h2>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 tabular-nums">
              {unreadCount}
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/40 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/70 transition shrink-0"
          >
            <CheckCircleLinearIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-xs">
          <NotificationsSkeleton count={5} />
        </div>
      ) : error ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 py-14 px-4 text-center space-y-3 shadow-xs">
          <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
            <BellLinearIcon className="w-5 h-5" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
          <button
            type="button"
            onClick={() => fetchNotifications(false)}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Retry
          </button>
        </div>
      ) : safeNotifications.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 py-16 px-4 text-center space-y-2.5 shadow-xs">
          <div className="w-11 h-11 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500">
            <BellLinearIcon className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            All caught up.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No notifications yet.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((section) => (
            <section key={section.label} className="space-y-2">
              <h3 className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {section.label}
              </h3>
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden shadow-xs">
                {section.items.map((n) => {
                  const visual = getNotificationVisual(n.type);
                  const timestamp = n.updatedAt || n.createdAt || '';
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleOpen(n)}
                      className={`w-full text-left px-3.5 sm:px-4 py-3.5 flex items-center gap-3 transition ${
                        !n.isRead
                          ? 'bg-indigo-50/55 dark:bg-indigo-950/25 hover:bg-indigo-50/90 dark:hover:bg-indigo-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${visual.bg}`}
                      >
                        <visual.Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p
                          className={`text-sm leading-snug break-words ${
                            !n.isRead
                              ? 'font-medium text-slate-900 dark:text-slate-100'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {n.message || 'New notification'}
                        </p>
                        {timestamp && (
                          <p className="text-xs text-slate-400 dark:text-slate-500">
                            {formatRelativeTime(timestamp)}
                          </p>
                        )}
                      </div>
                      {!n.isRead && (
                        <span
                          aria-label="Unread"
                          className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
