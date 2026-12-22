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
                className="relative p-3 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 text-[10px] font-bold bg-rose-600 text-white rounded-full leading-none">
            {unreadCount}
          </span>
                )}
            </button>

            {open && (
                <div className="absolute bottom-full right-0 mb-3 w-72 sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-40 overflow-hidden">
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
                    {new Date(n.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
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
