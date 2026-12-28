import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from "@/lib/navigation";
import { BellBoldIcon, BellLinearIcon } from '@solar-icons/react';
import api from "@/lib/apiClient";

export default function NotificationBell() {
    const navigate = useNavigate();
    const location = useLocation();
    const [unreadCount, setUnreadCount] = useState(0);
    const isActive = location.pathname === '/notifications';

    const fetchNotifications = async () => {
        try {
            const { data } = await api.get('/notifications');
            setUnreadCount(data.unreadCount || 0);
        } catch {
        }
    };

    useEffect(() => {
        fetchNotifications();
        const interval = setInterval(fetchNotifications, 15000);
        return () => clearInterval(interval);
    }, []);

    return (
        <button
            type="button"
            onClick={() => navigate('/notifications')}
            aria-label="Notifications"
            className="relative w-10 h-10 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
            <span
                className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                    isActive
                        ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400'
                        : ''
                }`}
            >
                {isActive ? (
                    <BellBoldIcon className="w-5 h-5" />
                ) : (
                    <BellLinearIcon className="w-5 h-5" />
                )}
            </span>
            {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 text-[10px] font-bold bg-rose-600 text-white rounded-full leading-none">
                    {unreadCount}
                </span>
            )}
        </button>
    );
}
