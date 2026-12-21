import { useEffect, useState } from 'react';
import api from '../api/axios';

export default function NotificationBell() {
    const [open, setOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notifications, setNotifications] = useState([]);

    const fetchNotifications = async () => {
        try {
            const { data } = await api.get('/notifications');
            setUnreadCount(data.unreadCount || 0);
            setNotifications(data.notifications || []);
        } catch {
            // Ignore transient errors
        }
    };

    useEffect(() => {
        fetchNotifications();
        const interval = setInterval(fetchNotifications, 15000); // Refresh every 15s
        return () => clearInterval(interval);
    }, []);

    const handleToggleOpen = async () => {
        const next = !open;
        setOpen(next);
        if (next && unreadCount > 0) {
            await api.patch('/notifications/read-all');
            setUnreadCount(0);
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        }
    };

    return (
        <div className="relative">
            <button
                type="button"
                onClick={handleToggleOpen}
                aria-label="Notifications"
                className="relative px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-sm transition"
            >
                🔔
                {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 text-[10px] font-bold bg-rose-600 text-white rounded-full">
            {unreadCount}
          </span>
                )}
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-30 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Notifications
            </span>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                            ✕
                        </button>
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        {notifications.length === 0 ? (
                            <p className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                                No notifications yet.
                            </p>
                        ) : (
                            notifications.map((n) => (
                                <div
                                    key={n.id}
                                    className={`p-3 text-xs space-y-1 ${
                                        !n.isRead ? 'bg-indigo-50/60 dark:bg-indigo-950/40' : ''
                                    }`}
                                >
                                    <p className="text-slate-800 dark:text-slate-200">{n.message}</p>
                                    <span className="text-[11px] text-slate-400 block">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
