import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle';
import CampusFeed from '../components/CampusFeed';
import ResourcesVault from '../components/ResourcesVault';
import UserProfile from '../components/UserProfile';
import SearchPage from '../components/SearchPage';
import NotificationsPage from '../components/NotificationsPage';
import AnnouncementsPage from '../components/AnnouncementsPage';

export default function Home() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const [drawerSection, setDrawerSection] = useState('MENU'); // 'MENU' | 'SETTINGS' | 'PRIVACY'
    const [prefs, setPrefs] = useState(() =>
        JSON.parse(localStorage.getItem('userPreferences') || '{"emailNotifs":true,"pushNotifs":true}')
    );
    const [privacy, setPrivacy] = useState(() =>
        JSON.parse(localStorage.getItem('userPrivacy') || '{"scope":"ALL","showPhoto":true,"showEmail":true}')
    );
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    const isAuthenticated = Boolean(token && user);

    const updatePrefs = (next) => {
        const updated = { ...prefs, ...next };
        setPrefs(updated);
        localStorage.setItem('userPreferences', JSON.stringify(updated));
    };

    const updatePrivacy = (next) => {
        const updated = { ...privacy, ...next };
        setPrivacy(updated);
        localStorage.setItem('userPrivacy', JSON.stringify(updated));
    };

    const activeTab =
        pathname === '/announcements'
            ? 'ANNOUNCEMENTS'
            : pathname === '/repository' || pathname === '/resources'
              ? 'REPOSITORY'
              : pathname === '/explore' || pathname === '/search'
                ? 'EXPLORE'
                : pathname === '/notifications'
                  ? 'NOTIFICATIONS'
                  : pathname === '/profile'
                    ? 'PROFILE'
                    : 'HOME';

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    const navBtnClass = (tab) =>
        `px-3 py-1.5 rounded-lg text-sm font-medium transition ${
            activeTab === tab
                ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            {activeTab !== 'EXPLORE' && activeTab !== 'PROFILE' && (
                <nav className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between sticky top-0 z-10">
                    <button
                        type="button"
                        onClick={() => setMenuOpen(true)}
                        aria-label="Open menu"
                        className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                            <line x1="4" x2="20" y1="12" y2="12" />
                            <line x1="4" x2="20" y1="6" y2="6" />
                            <line x1="4" x2="20" y1="18" y2="18" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/')}
                        className="text-base sm:text-lg font-bold text-indigo-600 dark:text-indigo-400 hover:opacity-80 transition cursor-pointer whitespace-nowrap"
                    >
                        Utkal Campus
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate('/notifications')}
                        aria-label="Notifications"
                        title="Notifications"
                        className={`p-1.5 rounded-full transition ${
                            activeTab === 'NOTIFICATIONS'
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                    </button>
                </nav>
            )}

            {/* Hamburger Drawer */}
            {menuOpen && (
                <div
                    className="fixed inset-0 z-50 flex bg-black/50"
                    onClick={() => setMenuOpen(false)}
                >
                    <aside
                        className="w-72 max-w-[80vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                {drawerSection !== 'MENU' ? (
                                    <button
                                        type="button"
                                        onClick={() => setDrawerSection('MENU')}
                                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                                    >
                                        ← Back
                                    </button>
                                ) : (
                                    <span className="text-base font-bold text-indigo-600 dark:text-indigo-400">
                                        Utkal Campus
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        setDrawerSection('MENU');
                                    }}
                                    aria-label="Close menu"
                                    className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                >
                                    ✕
                                </button>
                            </div>

                            {drawerSection === 'MENU' ? (
                                <>
                                    {/* Identity Header */}
                                    <div className="space-y-1">
                                        {isAuthenticated ? (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMenuOpen(false);
                                                    navigate('/profile');
                                                }}
                                                className="w-full flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 transition text-left"
                                            >
                                                {user.profilePictureUrl && privacy.showPhoto ? (
                                                    <img
                                                        src={user.profilePictureUrl}
                                                        alt={user.fullName || 'Student'}
                                                        className="w-10 h-10 rounded-full object-cover shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-sm flex items-center justify-center shrink-0">
                                                        {(user.fullName || 'S').charAt(0).toUpperCase()}
                                                    </div>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                                        {user.fullName || 'Student'}
                                                    </p>
                                                    {user.department && (
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                                            {user.department}
                                                        </p>
                                                    )}
                                                </div>
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setMenuOpen(false);
                                                        navigate('/login');
                                                    }}
                                                    className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                                >
                                                    Sign in
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setMenuOpen(false);
                                                        navigate('/register');
                                                    }}
                                                    className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-xl text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition"
                                                >
                                                    Create account
                                                </button>
                                            </>
                                        )}
                                    </div>

                                    {/* Primary Navigation */}
                                    {isAuthenticated && (
                                        <div className="space-y-0.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMenuOpen(false);
                                                    navigate('/profile');
                                                }}
                                                className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px] text-slate-500 dark:text-slate-400 shrink-0">
                                                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                                                    <circle cx="12" cy="7" r="4" />
                                                </svg>
                                                <span>Profile</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMenuOpen(false);
                                                    navigate('/profile');
                                                }}
                                                className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px] text-slate-500 dark:text-slate-400 shrink-0">
                                                    <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                                                </svg>
                                                <span>Bookmarks</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMenuOpen(false);
                                                    navigate('/profile');
                                                }}
                                                className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px] text-slate-500 dark:text-slate-400 shrink-0">
                                                    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                                                </svg>
                                                <span>Activities</span>
                                            </button>
                                        </div>
                                    )}

                                    {/* Account & Preferences */}
                                    <div className="space-y-0.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                                        <button
                                            type="button"
                                            onClick={() => setDrawerSection('SETTINGS')}
                                            className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px] text-slate-500 dark:text-slate-400 shrink-0">
                                                <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                                                <circle cx="12" cy="12" r="3" />
                                            </svg>
                                            <span>Settings</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDrawerSection('PRIVACY')}
                                            className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px] text-slate-500 dark:text-slate-400 shrink-0">
                                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                                            </svg>
                                            <span>Privacy</span>
                                        </button>
                                    </div>
                                </>
                            ) : drawerSection === 'SETTINGS' ? (
                                <div className="space-y-4">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                        Preferences
                                    </h3>
                                    <div className="flex items-center justify-between py-1">
                                        <span className="text-sm text-slate-700 dark:text-slate-300">Appearance</span>
                                        <ThemeToggle />
                                    </div>
                                    <label className="flex items-center justify-between py-1 cursor-pointer">
                                        <span className="text-sm text-slate-700 dark:text-slate-300">Email notifications</span>
                                        <input
                                            type="checkbox"
                                            checked={prefs.emailNotifs}
                                            onChange={(e) => updatePrefs({ emailNotifs: e.target.checked })}
                                            className="rounded text-indigo-600"
                                        />
                                    </label>
                                    <label className="flex items-center justify-between py-1 cursor-pointer">
                                        <span className="text-sm text-slate-700 dark:text-slate-300">Push notifications</span>
                                        <input
                                            type="checkbox"
                                            checked={prefs.pushNotifs}
                                            onChange={(e) => updatePrefs({ pushNotifs: e.target.checked })}
                                            className="rounded text-indigo-600"
                                        />
                                    </label>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                        Privacy
                                    </h3>
                                    <div className="space-y-1.5">
                                        <span className="text-xs text-slate-500 dark:text-slate-400">Audience scope</span>
                                        <select
                                            value={privacy.scope}
                                            onChange={(e) => updatePrivacy({ scope: e.target.value })}
                                            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                                        >
                                            <option value="ALL">All users</option>
                                            <option value="DEPARTMENT">Department only</option>
                                        </select>
                                    </div>
                                    <label className="flex items-center justify-between py-1 cursor-pointer">
                                        <span className="text-sm text-slate-700 dark:text-slate-300">Show profile photo</span>
                                        <input
                                            type="checkbox"
                                            checked={privacy.showPhoto}
                                            onChange={(e) => updatePrivacy({ showPhoto: e.target.checked })}
                                            className="rounded text-indigo-600"
                                        />
                                    </label>
                                    <label className="flex items-center justify-between py-1 cursor-pointer">
                                        <span className="text-sm text-slate-700 dark:text-slate-300">Show email ID</span>
                                        <input
                                            type="checkbox"
                                            checked={privacy.showEmail}
                                            onChange={(e) => updatePrivacy({ showEmail: e.target.checked })}
                                            className="rounded text-indigo-600"
                                        />
                                    </label>
                                </div>
                            )}
                        </div>

                        {isAuthenticated && (
                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => {
                                        localStorage.removeItem('token');
                                        localStorage.removeItem('user');
                                        navigate('/login');
                                    }}
                                    className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2 text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl transition"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px] shrink-0">
                                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                        <polyline points="16 17 21 12 16 7" />
                                        <line x1="21" x2="9" y1="12" y2="12" />
                                    </svg>
                                    <span>Log out</span>
                                </button>
                            </div>
                        )}
                    </aside>
                </div>
            )}

            <main className="max-w-3xl mx-auto px-3 sm:px-4 py-4 sm:py-8 pb-24">
                {activeTab === 'HOME' && <CampusFeed />}
                {activeTab === 'ANNOUNCEMENTS' && <AnnouncementsPage />}
                {activeTab === 'REPOSITORY' && <ResourcesVault />}
                {activeTab === 'EXPLORE' && <SearchPage />}
                {activeTab === 'NOTIFICATIONS' && <NotificationsPage />}
                {activeTab === 'PROFILE' && <UserProfile />}
            </main>

            {/* Sticky Bottom Navbar */}
            <nav
                aria-label="Bottom Navigation"
                className="fixed bottom-0 left-0 right-0 z-30 h-14 flex items-center justify-around px-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800"
            >
                <button
                    type="button"
                    onClick={() => navigate('/')}
                    aria-label="Home"
                    title="Home"
                    className={`p-2 transition ${
                        activeTab === 'HOME'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={activeTab === 'HOME' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                        <polyline points="9 22 9 12 15 12 15 22" />
                    </svg>
                </button>
                <button
                    type="button"
                    onClick={() => navigate('/announcements')}
                    aria-label="Announcements"
                    title="Announcements"
                    className={`p-2 transition ${
                        activeTab === 'ANNOUNCEMENTS'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={activeTab === 'ANNOUNCEMENTS' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                        <path d="m3 11 18-5v12L3 14v-3z" />
                        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
                    </svg>
                </button>
                <button
                    type="button"
                    onClick={() => navigate('/repository')}
                    aria-label="Repository"
                    title="Academic Repository"
                    className={`p-2 transition ${
                        activeTab === 'REPOSITORY'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={activeTab === 'REPOSITORY' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                    </svg>
                </button>
                <button
                    type="button"
                    onClick={() => navigate('/explore')}
                    aria-label="Explore"
                    title="Explore"
                    className={`p-2 transition ${
                        activeTab === 'EXPLORE'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={activeTab === 'EXPLORE' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.3-4.3" />
                    </svg>
                </button>
            </nav>
        </div>
    );
}