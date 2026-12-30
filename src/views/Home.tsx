import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from "@/lib/navigation";
import {
    AltArrowLeftLinearIcon,
    Book2BoldIcon,
    Book2LinearIcon,
    BoxMinimalisticBoldIcon,
    BoxMinimalisticLinearIcon,
    MagnifierBoldIcon,
    MagnifierLinearIcon,
    UserLinearIcon,
} from '@solar-icons/react';
import api from "@/lib/apiClient";
import type { PostItem, UserProfile as UserProfileType } from '@/types/campus';
import { clearAuthSession } from '../utils/authSession';
import { saveComposeOrigin } from '../utils/composeMorph';
import { readStorageJson } from '../utils/storage';
import { DEFAULT_OG, applyOgMeta } from '../utils/ogMeta';
import Avatar from '../components/Avatar';
import ThemeToggle from '../components/ThemeToggle';
import CampusFeed from '../components/CampusFeed';
import ResourcesVault from '../components/ResourcesVault';
import UnifiedSearchResults from '../components/UnifiedSearchResults';
import UserProfile from '../components/UserProfile';
import SearchPage from '../components/SearchPage';
import NotificationsPage from '../components/NotificationsPage';
import NotificationBell from '../components/NotificationBell';
import { NoticeActiveIcon, NoticeIcon, PostActiveIcon, PostIcon } from '../components/icons';

const iconProps = {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
};

const drawerBtn =
    'w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition';
const drawerIcon = 'w-[18px] h-[18px] text-slate-500 dark:text-slate-400 shrink-0';

export default function Home() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const [localPath, setLocalPath] = useState(pathname);
    useEffect(() => {
        setLocalPath(pathname);
    }, [pathname]);
    useEffect(() => {
        const onPopState = () => {
            setLocalPath(window.location.pathname || '/');
        };
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, []);
    const effectivePath = localPath;
    const [tabsVisible, setTabsVisible] = useState(true);
    const lastScrollYRef = useRef(0);
    const rafRef = useRef<number | null>(null);
    const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const [tabIndicator, setTabIndicator] = useState({ left: 0, width: 0, ready: false });

    const initialQuery =
        typeof window !== 'undefined'
            ? (new URLSearchParams(window.location.search).get('q') || '').trim()
            : '';
    const [searchOpen, setSearchOpen] = useState(() => Boolean(initialQuery));
    const [searchQuery, setSearchQuery] = useState(() => initialQuery);
    const [submittedQuery, setSubmittedQuery] = useState(() => initialQuery);
    const [searchAll, setSearchAll] = useState(() => Boolean(initialQuery));
    const homeTab = searchAll && submittedQuery
        ? 'ALL'
        : effectivePath.startsWith('/notices')
          ? 'ANNOUNCEMENTS'
          : effectivePath.startsWith('/resources')
            ? 'RESOURCES'
            : effectivePath.startsWith('/claimdesk')
              ? 'LOST_AND_FOUND'
              : 'POSTS';
    const [visitedTabs, setVisitedTabs] = useState<Record<string, boolean>>(() => ({
        [homeTab]: true,
    }));
    useEffect(() => {
        setVisitedTabs((prev) => (prev[homeTab] ? prev : { ...prev, [homeTab]: true }));
    }, [homeTab]);
    useEffect(() => {
        const updateIndicator = () => {
            const el = tabRefs.current[homeTab];
            if (!el) return;
            setTabIndicator({
                left: el.offsetLeft,
                width: el.offsetWidth,
                ready: true,
            });
        };
        updateIndicator();
        const raf1 = requestAnimationFrame(updateIndicator);
        const timer = setTimeout(updateIndicator, 220);
        window.addEventListener('resize', updateIndicator);
        return () => {
            cancelAnimationFrame(raf1);
            clearTimeout(timer);
            window.removeEventListener('resize', updateIndicator);
        };
    }, [homeTab, submittedQuery]);
    const [suggestions, setSuggestions] = useState<PostItem[]>([]);
    const [searchFocused, setSearchFocused] = useState(false);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const searchContainerRef = useRef<HTMLElement | null>(null);

    useEffect(() => {
        if (searchOpen) {
            searchInputRef.current?.focus();
            setSearchFocused(true);
        }
    }, [searchOpen]);

    useEffect(() => {
        if (searchOpen && searchFocused) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [searchOpen, searchFocused]);

    useEffect(() => {
        if (!searchOpen || !searchFocused) return;
        const vv = window.visualViewport;
        if (!vv) return;
        let minHeight = vv.height;
        const handleResize = () => {
            if (vv.height < minHeight) {
                minHeight = vv.height;
                return;
            }
            if (vv.height - minHeight > 120) {
                setSearchFocused(false);
                searchInputRef.current?.blur();
            }
        };
        vv.addEventListener('resize', handleResize);
        return () => vv.removeEventListener('resize', handleResize);
    }, [searchOpen, searchFocused]);

    useEffect(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!searchOpen || q.length < 2) {
            setSuggestions([]);
            return;
        }
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const { data } = await api.get<PostItem[] | { content?: PostItem[] }>('/posts', { signal: controller.signal });
                const list = Array.isArray(data) ? data : data?.content || [];
                const matched = list
                    .filter(
                        (p) =>
                            (p.title || '').toLowerCase().includes(q) ||
                            (p.content || '').toLowerCase().includes(q) ||
                            (p.authorName || '').toLowerCase().includes(q)
                    )
                    .slice(0, 6);
                setSuggestions(matched);
            } catch (err: unknown) {
                const e = err as { name?: string; code?: string };
                if (e?.name !== 'CanceledError' && e?.code !== 'ERR_CANCELED') {
                    setSuggestions([]);
                }
            }
        }, 400);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [searchOpen, searchQuery]);

    const [prefs, setPrefs] = useState(() =>
        readStorageJson('userPreferences', { pushNotifs: true })
    );
    const [privacy, setPrivacy] = useState(() =>
        readStorageJson('userPrivacy', { scope: 'ALL' })
    );
    const token = localStorage.getItem('token');
    const user = readStorageJson<Partial<UserProfileType> | null>('user', null);
    const isAuthenticated = Boolean(token && user);

    const updatePrefs = (next: Partial<typeof prefs>) => {
        const updated = { ...prefs, ...next };
        setPrefs(updated);
        localStorage.setItem('userPreferences', JSON.stringify(updated));
    };

    const updatePrivacy = (next: Partial<typeof privacy>) => {
        const updated = { ...privacy, ...next };
        setPrivacy(updated);
        localStorage.setItem('userPrivacy', JSON.stringify(updated));
    };

    const activeTab = (
        effectivePath === '/explore' || effectivePath === '/search'
            ? 'EXPLORE'
            : effectivePath === '/notifications'
              ? 'NOTIFICATIONS'
              : effectivePath.startsWith('/profile') || effectivePath.startsWith('/@')
                ? 'PROFILE'
                : 'HOME'
    ) as 'HOME' | 'EXPLORE' | 'NOTIFICATIONS' | 'PROFILE' | 'ANNOUNCEMENTS' | 'REPOSITORY';

    useEffect(() => {
        setTabsVisible(true);
    }, [homeTab, activeTab, effectivePath]);

    useEffect(() => {
        if (activeTab === 'PROFILE') return;
        const tabTitle =
            activeTab === 'ANNOUNCEMENTS'
                ? 'Notices'
                : activeTab === 'REPOSITORY'
                  ? 'Academics'
                  : activeTab === 'EXPLORE'
                    ? 'Explore'
                    : activeTab === 'NOTIFICATIONS'
                      ? 'Notifications'
                      : homeTab === 'ANNOUNCEMENTS'
                        ? 'Notices'
                        : homeTab === 'RESOURCES'
                          ? 'Academics'
                          : homeTab === 'LOST_AND_FOUND'
                            ? 'Claim Desk'
                            : homeTab === 'ALL'
                              ? 'Search'
                              : 'Home';
        applyOgMeta({ ...DEFAULT_OG, tabTitle });
    }, [activeTab, homeTab]);

    useEffect(() => {
        if (activeTab !== 'HOME') return;
        lastScrollYRef.current = window.scrollY || 0;
        const onScroll = () => {
            if (rafRef.current) return;
            rafRef.current = requestAnimationFrame(() => {
                rafRef.current = null;
                const y = window.scrollY || 0;
                const delta = y - lastScrollYRef.current;
                lastScrollYRef.current = y;
                if (y <= 16) {
                    setTabsVisible(true);
                } else if (y > 56 && delta > 10) {
                    setTabsVisible(false);
                } else if (delta < -4) {
                    setTabsVisible(true);
                }
            });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            window.removeEventListener('scroll', onScroll);
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
        };
    }, [activeTab]);

    const isFeed = activeTab === 'HOME' || activeTab === 'ANNOUNCEMENTS';

    const handleLogout = () => {
        clearAuthSession();
        navigate('/login', { replace: true });
    };

    const goTo = (path: string) => {
        navigate(path);
    };

    const linkClass = (active: boolean) =>
        `px-3 py-1.5 rounded-lg text-sm font-medium text-center transition ${
            active
                ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`;

    const iconBtnClass = (active: boolean) =>
        `p-2 rounded-full transition motion-safe:hover:scale-110 motion-safe:active:scale-95 ${
            active
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`;

    const links = [
        {
            label: 'Feed',
            path: '/',
            active: isFeed,
            icon: <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10" />,
        },
        {
            label: 'Academics',
            path: '/resources',
            active: activeTab === 'REPOSITORY',
            icon: <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />,
        },
        {
            label: 'Profile',
            path: '/profile',
            active: activeTab === 'PROFILE',
            icon: <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" />,
        },
    ];

    const activeIndex = links.findIndex((l) => l.active);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <style>{`
                @keyframes fadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
                @keyframes slideIn { from { transform: translateX(100%); } to { transform: none; } }
            `}</style>
            {activeTab !== 'PROFILE' && (
            <header ref={searchContainerRef} className="sticky top-0 z-30 h-14 flex items-center bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md">
                <div className="w-full px-4 lg:px-8 py-2.5 flex items-center justify-between gap-3">
                    {searchOpen ? (
                        <form
                            role="search"
                            onSubmit={(e) => {
                                e.preventDefault();
                                const nextQuery = searchQuery.trim();
                                setSubmittedQuery(nextQuery);
                                setSearchAll(Boolean(nextQuery));
                                setSuggestions([]);
                                setSearchFocused(false);
                                searchInputRef.current?.blur();
                                const targetPath =
                                    pathname !== '/' && pathname !== '/posts'
                                        ? '/posts'
                                        : pathname;
                                const nextUrl = nextQuery
                                    ? `${targetPath}?q=${encodeURIComponent(nextQuery)}`
                                    : targetPath;
                                window.history.replaceState(null, '', nextUrl);
                                if (pathname !== '/' && pathname !== '/posts') {
                                    navigate(nextUrl);
                                }
                            }}
                            className="w-full flex items-center gap-2 min-h-[40px]"
                        >
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setSubmittedQuery('');
                                    setSearchAll(false);
                                    setSuggestions([]);
                                    setSearchOpen(false);
                                    if (window.location.search) {
                                        window.history.replaceState(
                                            null,
                                            '',
                                            window.location.pathname
                                        );
                                    }
                                }}
                                aria-label="Back"
                                className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                            >
                                <AltArrowLeftLinearIcon className="w-5 h-5" />
                            </button>
                            <div className="relative flex-1 flex items-center min-w-0">
                                <input
                                    ref={searchInputRef}
                                    type="search"
                                    enterKeyHint="search"
                                    inputMode="search"
                                    autoComplete="off"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    value={searchQuery}
                                    onFocus={() => setSearchFocused(true)}
                                    onBlur={() => setSearchFocused(false)}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Escape') {
                                            setSearchQuery('');
                                            setSuggestions([]);
                                            setSearchOpen(false);
                                        }
                                    }}
                                    placeholder="Search Utkal Campus..."
                                    aria-label="Search Utkal Campus"
                                    className="w-full min-w-0 bg-slate-100 dark:bg-slate-800 rounded-full pl-4 pr-9 py-2 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchQuery('');
                                            setSubmittedQuery('');
                                            setSearchAll(false);
                                            setSuggestions([]);
                                            searchInputRef.current?.focus();
                                        }}
                                        aria-label="Clear search"
                                        className="absolute right-2.5 w-6 h-6 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </form>
                    ) : (
                        <>
                    <button type="button" onClick={() => navigate('/')} aria-label="Home" className="flex items-center gap-2 min-h-[40px]">
                        <img
                            src="/logo-light.png"
                            alt=""
                            className="h-5 w-auto object-contain shrink-0 dark:hidden"
                        />
                        <img
                            src="/logo-dark.png"
                            alt=""
                            className="h-5 w-auto object-contain shrink-0 hidden dark:block"
                        />
                        <span className="text-lg font-extrabold tracking-tight whitespace-nowrap text-slate-900 dark:text-slate-100">
                            Utkal Campus
                        </span>
                    </button>

                    <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setSearchOpen(true)} aria-label="Search" className={iconBtnClass(false)}>
                            <MagnifierLinearIcon className="w-5 h-5" />
                        </button>
                        <NotificationBell/>
                        <button
                            type="button"
                            onClick={async () => {
                                if (user?.username) {
                                    navigate(`/@${encodeURIComponent(user.username)}`);
                                    return;
                                }
                                try {
                                    const res = await api.get<UserProfileType>('/profile');
                                    if (res.data?.username) {
                                        const updated = { ...(user || {}), username: res.data.username };
                                        localStorage.setItem('user', JSON.stringify(updated));
                                        navigate(`/@${encodeURIComponent(res.data.username)}`);
                                        return;
                                    }
                                } catch {
                                }
                                navigate('/profile');
                            }}
                            aria-label="Profile"
                            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                            {user?.profilePictureUrl ? (
                                <Avatar
                                    src={user.profilePictureUrl}
                                    name={user.fullName}
                                    sizeClass="w-7 h-7 text-xs font-semibold"
                                />
                            ) : (
                                <UserLinearIcon className="w-5 h-5" />
                            )}
                        </button>
                    </div>
                        </>
                    )}
                </div>
                {searchOpen && searchFocused && (
                    <div className="fixed inset-x-0 top-[61px] bottom-0 z-40 bg-slate-50 dark:bg-slate-950 overflow-y-auto px-4 lg:px-8 py-2">
                        {suggestions.length > 0 && (
                            <div className="max-w-2xl mx-auto divide-y divide-slate-200/70 dark:divide-slate-800/70">
                                {suggestions.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => {
                                            setSearchFocused(false);
                                            setSearchOpen(false);
                                            searchInputRef.current?.blur();
                                            navigate(`/posts/${item.id}`, { state: { post: item } });
                                        }}
                                        className="w-full py-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-900/70 rounded-lg px-2 transition"
                                    >
                                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                            {(item.category === 'ANNOUNCEMENT' || item.category === 'LOST_AND_FOUND') && item.title
                                                ? item.title
                                                : item.content}
                                        </div>
                                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                            {item.authorName}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </header>
            )}

            

            <main className="max-w-3xl mx-auto px-3 sm:px-4 pt-0.5 pb-4 sm:pt-1 sm:pb-8">
                <div key={activeTab} className="motion-safe:animate-[fadeUp_.35s_ease-out]">
                    {activeTab === 'HOME' && (
                        <div className="space-y-4">
                            <div
                                className={`sticky top-14 z-20 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-md transition-transform duration-150 ease-out ${
                                    tabsVisible
                                        ? 'translate-y-0 opacity-100 pointer-events-auto'
                                        : '-translate-y-full opacity-0 pointer-events-none'
                                }`}
                            >
                            <div role="tablist" aria-label="Home sections" className="relative flex items-center justify-between gap-4 overflow-x-auto no-scrollbar border-b border-slate-200/50 dark:border-slate-800/50">
                                {[
                                    ...(submittedQuery ? [{ key: 'ALL', label: 'All', Icon: MagnifierLinearIcon, ActiveIcon: MagnifierBoldIcon }] : []),
                                    { key: 'POSTS', label: submittedQuery ? 'Posts' : 'Feed', Icon: PostIcon, ActiveIcon: PostActiveIcon },
                                    { key: 'ANNOUNCEMENTS', label: 'Notices', Icon: NoticeIcon, ActiveIcon: NoticeActiveIcon },
                                    { key: 'LOST_AND_FOUND', label: 'Claim Desk', Icon: BoxMinimalisticLinearIcon, ActiveIcon: BoxMinimalisticBoldIcon },
                                    { key: 'RESOURCES', label: submittedQuery ? 'Resources' : 'Academics', Icon: Book2LinearIcon, ActiveIcon: Book2BoldIcon },
                                ].map((t) => {
                                    const active = homeTab === t.key;
                                    const TabIcon = active ? t.ActiveIcon : t.Icon;
                                    return (
                                        <button
                                            key={t.key}
                                            ref={(el) => {
                                                tabRefs.current[t.key] = el;
                                            }}
                                            type="button"
                                            role="tab"
                                            aria-label={t.label}
                                            aria-selected={active}
                                            onClick={() => {
                                                if (t.key === 'ALL') {
                                                    setSearchAll(true);
                                                    return;
                                                }
                                                setSearchAll(false);
                                                const routeMap: Record<string, string> = {
                                                    POSTS: '/posts',
                                                    ANNOUNCEMENTS: '/notices',
                                                    RESOURCES: '/resources',
                                                    LOST_AND_FOUND: '/claimdesk',
                                                };
                                                const nextRoute = routeMap[t.key];
                                                if (nextRoute && effectivePath !== nextRoute) {
                                                    setLocalPath(nextRoute);
                                                    setVisitedTabs((prev) =>
                                                        prev[t.key] ? prev : { ...prev, [t.key]: true }
                                                    );
                                                    window.history.pushState(null, '', nextRoute);
                                                }
                                            }}
                                            className={`min-h-[34px] pt-1 pb-2 px-1 inline-flex items-center text-sm font-semibold whitespace-nowrap transition-colors duration-300 ${
                                                active
                                                    ? 'text-indigo-600 dark:text-indigo-400'
                                                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                                            }`}
                                        >
                                            <TabIcon className="w-5 h-5 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" />
                                            <span
                                                className={`grid transition-[grid-template-columns,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                                    active
                                                        ? 'grid-cols-[1fr] opacity-100 ml-1.5'
                                                        : 'grid-cols-[0fr] opacity-0 ml-0'
                                                }`}
                                            >
                                                <span className="overflow-hidden">{t.label}</span>
                                            </span>
                                        </button>
                                    );
                                })}
                                {tabIndicator.ready && (
                                    <span
                                        aria-hidden="true"
                                        style={{
                                            width: tabIndicator.width,
                                            transform: `translateX(${tabIndicator.left}px)`,
                                        }}
                                        className="pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-indigo-600 dark:bg-indigo-400 transition-[transform,width] duration-250 ease-out"
                                    />
                                )}
                            </div>
                            </div>
                            {submittedQuery ? (
                                <UnifiedSearchResults
                                    query={submittedQuery}
                                    filter={homeTab}
                                />
                            ) : (
                            <>
                            {visitedTabs.POSTS && (
                                <div className={homeTab === 'POSTS' ? undefined : 'hidden'}>
                                    <CampusFeed key="posts" searchQuery="" />
                                </div>
                            )}
                            {visitedTabs.ANNOUNCEMENTS && (
                                <div className={homeTab === 'ANNOUNCEMENTS' ? undefined : 'hidden'}>
                                    <CampusFeed
                                        key="announcements"
                                        searchQuery={submittedQuery}
                                        categoryFilter="ANNOUNCEMENT"
                                    />
                                </div>
                            )}
                            {visitedTabs.RESOURCES && (
                                <div className={homeTab === 'RESOURCES' ? undefined : 'hidden'}>
                                    <ResourcesVault searchQuery={submittedQuery} />
                                </div>
                            )}
                            {visitedTabs.LOST_AND_FOUND && (
                                <div className={homeTab === 'LOST_AND_FOUND' ? undefined : 'hidden'}>
                                    <CampusFeed
                                        key="lost-found"
                                        searchQuery={submittedQuery}
                                        categoryFilter="LOST_AND_FOUND"
                                    />
                                </div>
                            )}
                            </>
                            )}
                        </div>
                    )}
                    {activeTab === 'ANNOUNCEMENTS' && (
                        <CampusFeed
                            key="announcements-standalone"
                            searchQuery={submittedQuery}
                            categoryFilter="ANNOUNCEMENT"
                        />
                    )}
                    {activeTab === 'REPOSITORY' && <ResourcesVault />}
                    {activeTab === 'EXPLORE' && <SearchPage />}
                    {activeTab === 'NOTIFICATIONS' && <NotificationsPage />}
                    {activeTab === 'PROFILE' && <UserProfile key={`${pathname}:${user?.id || 'anon'}`} />}
                </div>
            </main>

            {isAuthenticated && activeTab !== 'PROFILE' && activeTab !== 'REPOSITORY' && !(activeTab === 'HOME' && homeTab === 'RESOURCES') && (
                <button
                    type="button"
                    onClick={(e) => {
                        saveComposeOrigin(e.currentTarget);
                        const target =
                            activeTab === 'ANNOUNCEMENTS'
                                ? '/compose?type=announcement'
                                : activeTab === 'HOME' && homeTab === 'LOST_AND_FOUND'
                                  ? '/compose?type=lost-found'
                                  : '/compose?type=post';
                        navigate(target);
                    }}
                    aria-label="Create"
                    className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-700 active:scale-90 text-white shadow-lg flex items-center justify-center text-2xl font-light transition-[transform,background-color] duration-150 ease-out"
                >
                    +
                </button>
            )}
        </div>
    );
}