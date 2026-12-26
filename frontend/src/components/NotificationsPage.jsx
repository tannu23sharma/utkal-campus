import { useEffect, useState } from 'react';
import api from '../api/axios';
import { formatRelativeTime } from '../utils/formatTime';
import { NotificationsSkeleton } from './Skeletons';
import { useNavigate } from 'react-router-dom';
import { plainText } from '../utils/plainText';

export default function NotificationsPage() {
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchNotifications = async () => {
        setLoading(true);
        setError('');
        try {
            const { data } = await api.get('/notifications');
            const list = Array.isArray(data)
                ? data
                : Array.isArray(data?.notifications)
                    ? data.notifications
                    : [];
            setNotifications(list);
        } catch {
            setError('Failed to load notifications.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNotifications();
    }, []);

    const handleMarkAllRead = async () => {
        try {
            await api.patch('/notifications/read-all');
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        } catch {
            // Ignore transient errors
        }
    };

    const safeNotifications = Array.isArray(notifications) ? notifications.filter(Boolean) : [];
    const unreadCount = safeNotifications.filter((n) => !n.isRead).length;

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between pb-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Notifications
                </h2>
                {unreadCount > 0 && (
                    <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                        Mark all read
                    </button>
                )}
            </div>

            {loading ? (
                <NotificationsSkeleton count={5} />
            ) : error ? (
                <div className="py-12 text-center space-y-2">
                    <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
                    <button
                        type="button"
                        onClick={fetchNotifications}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                        Retry
                    </button>
                </div>
            ) : safeNotifications.length === 0 ? (
                <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
                    No notifications yet.
                </div>
            ) : (
                <div className="space-y-1">
                    {safeNotifications.map((n, idx) => (
                        <div
                            key={n.id ?? idx}
                            onClick={() => n.postId && navigate(`/posts/${n.postId}`)}
                            className={`py-4 px-3 cursor-pointer space-y-1 ${
                                !n.isRead ? 'bg-indigo-50/60 dark:bg-indigo-950/30 rounded-lg' : ''
                            }`}
                        >
                            <p className="text-sm text-slate-800 dark:text-slate-200">
                                {plainText(n.message) || 'New notification'}
                            </p>
                            {n.createdAt && (
                                <p className="text-xs text-slate-400">
                                    {formatRelativeTime(n.createdAt)}
                                </p>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
