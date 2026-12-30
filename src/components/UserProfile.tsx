import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from "@/lib/navigation";
import {
    AltArrowLeftLinearIcon,
    Book2BoldIcon,
    Book2LinearIcon,
    BookmarkBoldIcon,
    BookmarkLinearIcon,
    HistoryBoldIcon,
    HistoryLinearIcon,
    SettingsLinearIcon as SettingsIcon,
} from '@solar-icons/react';
import { PostActiveIcon, PostIcon } from './icons';
import { useSmartBack } from '../utils/useSmartBack';
import api from "@/lib/apiClient";
import type { PostItem, UserProfile as UserProfileType } from '@/types/campus';
import PostCard from './PostCard';
import ResourceCard from './ResourceCard';
import ConfirmModal from './ConfirmModal';
import { ProfileSkeleton } from './Skeletons';
import Avatar from './Avatar';
import { DEFAULT_OG, useOgMeta } from '../utils/ogMeta';
import { getFeedCache, setFeedCache } from '../utils/feedCache';

const ImageGalleryModal = lazy(() => import('./ImageGalleryModal'));

interface ActivityRefPost {
    id: number;
    title?: string;
    content: string;
    authorId?: number;
    authorName: string;
    authorAvatarUrl?: string | null;
}

interface ActivityParentComment {
    id: number;
    content: string;
    authorId?: number;
    authorName: string;
    authorAvatarUrl?: string | null;
}

interface ActivityItem {
    id: number;
    content: string;
    authorId?: number;
    authorName: string;
    authorAvatarUrl?: string | null;
    replyToName?: string | null;
    post?: ActivityRefPost | null;
    parentComment?: ActivityParentComment | null;
}

type ProfileSection = 'POSTS' | 'UPLOADS' | 'BOOKMARKS' | 'ACTIVITIES';

export default function UserProfile() {
    const navigate = useNavigate();
    const { userId, username } = useParams();
    const cleanUsername = username ? (username.startsWith('@') ? username.slice(1) : username) : null;
    const goBack = useSmartBack('/posts');
    const [myUserId, setMyUserId] = useState<number | string | null>(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}') as Partial<UserProfileType>;
        return stored.id || null;
    });
    const myUserIdRef = useRef(myUserId);
    myUserIdRef.current = myUserId;
    const profileCacheKey = `profile:${cleanUsername ? cleanUsername.toLowerCase() : userId || 'me'}`;
    const initialCachedProfile = getFeedCache(profileCacheKey) as {
        profile?: UserProfileType | null;
        bookmarkedPosts?: PostItem[];
        activityPosts?: ActivityItem[];
    } | null;
    const [profile, setProfile] = useState<UserProfileType | null>(() => initialCachedProfile?.profile || null);
    useOgMeta(
        profile?.username && profile?.fullName
            ? {
                  title: `${profile.fullName} (@${profile.username})`,
                  description:
                      [profile.course, profile.department].filter(Boolean).join(' · ') ||
                      'Student profile on Utkal Campus.',
                  image: `/api/og/image/profile/${encodeURIComponent(profile.username)}.png`,
                  type: 'profile',
                  tabTitle: 'Profile',
              }
            : DEFAULT_OG
    );
    const [bookmarkedPosts, setBookmarkedPosts] = useState<PostItem[]>(() => initialCachedProfile?.bookmarkedPosts || []);
    const [bookmarkedComments, setBookmarkedComments] = useState<
        Array<{
            id: number;
            content: string;
            createdAt: string;
            postId: number;
            postPublicId: string | null;
            isReply: boolean;
            authorName: string;
            authorUsername: string | null;
        }>
    >([]);

    const [activityPosts, setActivityPosts] = useState<ActivityItem[]>(() => initialCachedProfile?.activityPosts || []);
    const [loading, setLoading] = useState(() => !initialCachedProfile?.profile);
    const [activeSection, setActiveSection] = useState<ProfileSection>('POSTS');
    useEffect(() => {
        if (activeSection !== 'BOOKMARKS') return;
        let active = true;
        api.get<{
            items: Array<{
                id: number;
                content: string;
                createdAt: string;
                postId: number;
                postPublicId: string | null;
                isReply: boolean;
                authorName: string;
                authorUsername: string | null;
            }>;
        }>('/profile/bookmarked-comments')
            .then(({ data }) => {
                if (active) {
                    setBookmarkedComments(Array.isArray(data?.items) ? data.items : []);
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [activeSection]);
    const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const [tabIndicator, setTabIndicator] = useState({ left: 0, width: 0, ready: false });
    useEffect(() => {
        const updateIndicator = () => {
            const el = tabRefs.current[activeSection];
            if (!el) return;
            setTabIndicator({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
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
    }, [activeSection]);

    const [avatarPreview, setAvatarPreview] = useState<string>(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}') as Partial<UserProfileType>;
        return stored.profilePictureUrl || '';
    });
    const [bannerPreview, setBannerPreview] = useState<string>(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}') as Partial<UserProfileType>;
        return stored.bannerImageUrl || '';
    });
    const [avatarFailed, setAvatarFailed] = useState(false);
    const [galleryModal, setGalleryModal] = useState<'avatar' | 'banner' | null>(null);
    const [error, setError] = useState<string | null>(null);

    const fetchProfile = useCallback(async () => {
        const cached = getFeedCache(profileCacheKey) as Record<string, unknown> | null;
        const cachedProf = (cached?.['profile'] as UserProfileType | null) || null;
        const cachedBooks = (cached?.['bookmarkedPosts'] as PostItem[]) || [];
        const cachedActs = (cached?.['activityPosts'] as ActivityItem[]) || [];
        if (cachedProf) {
            setProfile(cachedProf);
            setBookmarkedPosts(cachedBooks);
            setActivityPosts(cachedActs);
            setLoading(false);
        } else {
            setLoading(true);
        }
        setError(null);
        try {
            const endpoint = cleanUsername
                ? `/profile/by-username/${encodeURIComponent(cleanUsername)}`
                : userId
                  ? `/profile/${userId}`
                  : '/profile';
            const { data } = await api.get<UserProfileType>(endpoint);
            setProfile(data);
            let nextBookmarks: PostItem[] = [];
            let nextActivities: ActivityItem[] = [];
            const stored = JSON.parse(localStorage.getItem('user') || '{}') as Partial<UserProfileType>;
            const isSelfResponse =
                (!userId && !cleanUsername) ||
                (stored.id && data?.id && String(stored.id) === String(data.id)) ||
                (cleanUsername && stored.username && cleanUsername.toLowerCase() === stored.username.toLowerCase());

            if (isSelfResponse && data?.id) {
                setMyUserId(data.id);
                const nextAvatar = data.profilePictureUrl || '';
                const nextBanner = data.bannerImageUrl || '';
                setAvatarPreview(nextAvatar);
                setBannerPreview(nextBanner);
                setAvatarFailed(false);
                localStorage.setItem(
                    'user',
                    JSON.stringify({
                        ...stored,
                        id: data.id,
                        username: data.username || stored.username,
                        profilePictureUrl: nextAvatar || undefined,
                        bannerImageUrl: nextBanner || undefined,
                    })
                );
            } else if ((userId || cleanUsername) && !myUserIdRef.current) {
                api.get<UserProfileType>('/profile').then(({ data: me }) => {
                    if (me?.id) {
                        setMyUserId(me.id);
                        const s = JSON.parse(localStorage.getItem('user') || '{}') as Partial<UserProfileType>;
                        const nextAvatar = me.profilePictureUrl || '';
                        const nextBanner = me.bannerImageUrl || '';
                        if (String(me.id) === String(data?.id)) {
                            setAvatarPreview(nextAvatar);
                            setBannerPreview(nextBanner);
                            setAvatarFailed(false);
                        }
                        localStorage.setItem(
                            'user',
                            JSON.stringify({
                                ...s,
                                id: me.id,
                                username: me.username || s.username,
                                profilePictureUrl: nextAvatar || undefined,
                                bannerImageUrl: nextBanner || undefined,
                            })
                        );
                    }
                }).catch(() => {});
            }

            const currentUserId = myUserIdRef.current;
            const isViewingSelf =
                (!userId && !cleanUsername) ||
                (Boolean(currentUserId) && Boolean(data?.id) && String(currentUserId) === String(data.id));

            if (isViewingSelf) {
                const savedIds = JSON.parse(localStorage.getItem('bookmarkedPosts') || '[]') as number[];
                const [postsRes, actRes] = await Promise.all([
                    savedIds.length > 0
                        ? api.get<PostItem[]>('/posts')
                        : Promise.resolve(null),
                    api.get<ActivityItem[]>('/me/activity'),
                ]);
                if (postsRes) {
                    nextBookmarks = postsRes.data.filter((p) => savedIds.includes(p.id));
                    setBookmarkedPosts(nextBookmarks);
                } else {
                    setBookmarkedPosts([]);
                }
                nextActivities = Array.isArray(actRes.data) ? actRes.data : [];
                setActivityPosts(nextActivities);
            } else {
                setBookmarkedPosts([]);
                setActivityPosts([]);
                setActiveSection((prev) =>
                    prev === 'BOOKMARKS' || prev === 'ACTIVITIES' ? 'POSTS' : prev
                );
            }
            setFeedCache(profileCacheKey, {
                profile: data,
                bookmarkedPosts: nextBookmarks,
                activityPosts: nextActivities,
            });
        } catch (err: unknown) {
            if (!cachedProf) {
                const status = (err as { response?: { status?: number } })?.response?.status;
                setError(status === 404 ? "We couldn't find that user." : "Couldn't load profile.");
            }
        } finally {
            setLoading(false);
        }
    }, [userId, cleanUsername, profileCacheKey]);

    useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    const handleToggleLike = async (postId: number) => {
        const { data } = await api.post<{ liked: boolean; likeCount: number }>(`/posts/${postId}/like`);
        setProfile((prev) =>
            prev
                ? {
                      ...prev,
                      myPosts: prev.myPosts.map((p) =>
                          p.id === postId
                              ? { ...p, likedByCurrentUser: data.liked, likeCount: data.likeCount }
                              : p
                      ),
                  }
                : prev
        );
    };

    const handleResolvePost = async (postId: number) => {
        const { data } = await api.patch<PostItem>(`/posts/${postId}/resolve`);
        setProfile((prev) =>
            prev
                ? {
                      ...prev,
                      myPosts: prev.myPosts.map((p) => (p.id === postId ? data : p)),
                  }
                : prev
        );
    };

    const [pendingDelete, setPendingDelete] = useState<{ type: 'post' | 'resource'; id: number } | null>(null);
    const [deleting, setDeleting] = useState(false);

    const handleDeletePost = (postId: number) => {
        setPendingDelete({ type: 'post', id: postId });
    };

    const handleDeleteResource = (resId: number) => {
        setPendingDelete({ type: 'resource', id: resId });
    };

    const confirmPendingDelete = async () => {
        if (!pendingDelete) return;
        setDeleting(true);
        try {
            if (pendingDelete.type === 'post') {
                await api.delete(`/posts/${pendingDelete.id}`);
                setProfile((prev) =>
                    prev
                        ? {
                              ...prev,
                              myPosts: prev.myPosts.filter((p) => p.id !== pendingDelete.id),
                          }
                        : prev
                );
            } else {
                await api.delete(`/resources/${pendingDelete.id}`);
                setProfile((prev) =>
                    prev
                        ? {
                              ...prev,
                              myResources: prev.myResources.filter((r) => r.id !== pendingDelete.id),
                          }
                        : prev
                );
            }
            setPendingDelete(null);
        } finally {
            setDeleting(false);
        }
    };

    if (loading) {
        return <ProfileSkeleton />;
    }

    if (error || !profile) {
        return (
            <div className="py-12 text-center space-y-3">
                <p className="text-sm text-[var(--text-muted)]">{error || 'User not found.'}</p>
                <button
                    type="button"
                    onClick={fetchProfile}
                    className="px-4 py-1.5 rounded-full text-xs font-medium bg-[var(--surface-muted)] text-[var(--text-primary)] hover:opacity-80 transition"
                >
                    Retry
                </button>
            </div>
        );
    }

    const isOwnProfile = (!userId && !cleanUsername) || (Boolean(myUserId) && Boolean(profile?.id) && String(myUserId) === String(profile.id));
    const displayedAvatar = (isOwnProfile ? (avatarPreview || profile?.profilePictureUrl) : profile?.profilePictureUrl) || '';
    const displayedBanner = (isOwnProfile ? (bannerPreview || profile?.bannerImageUrl) : profile?.bannerImageUrl) || '';

    const persistUserImage = async (field: 'profilePictureUrl' | 'bannerImageUrl', value: string) => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}') as Record<string, unknown>;
        const updated = { ...stored, [field]: value || undefined };
        if (!value) delete updated[field];
        localStorage.setItem('user', JSON.stringify(updated));
        window.dispatchEvent(new Event('user-updated'));
        try {
            await api.put('/profile/media', { [field]: value || '' });
        } catch {
        }
    };
    return (
        <div className="space-y-5">
            <div className="space-y-2">
                <div
                    role={isOwnProfile ? 'button' : undefined}
                    tabIndex={isOwnProfile ? 0 : undefined}
                    aria-label={isOwnProfile ? 'View background image' : undefined}
                    onClick={isOwnProfile ? () => setGalleryModal('banner') : undefined}
                    onKeyDown={
                        isOwnProfile
                            ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') setGalleryModal('banner');
                              }
                            : undefined
                    }
                    className={`no-press relative -mx-3 sm:-mx-4 h-32 bg-slate-200 dark:bg-slate-800/80 overflow-hidden group ${
                        isOwnProfile ? 'cursor-pointer' : ''
                    }`}
                >
                    {displayedBanner && (
                        <img
                            src={displayedBanner}
                            alt="Profile background"
                            className="w-full h-full object-cover"
                        />
                    )}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            (userId || cleanUsername) ? goBack() : navigate('/posts', { replace: true });
                        }}
                        aria-label="Back"
                        className="absolute top-[max(0.75rem,calc(env(safe-area-inset-top)+0.75rem))] left-3 w-10 h-10 rounded-full bg-slate-900/50 hover:bg-slate-900/70 text-white backdrop-blur flex items-center justify-center transition z-10 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                    >
                        <AltArrowLeftLinearIcon className="w-5 h-5" />
                    </button>
                    {isOwnProfile && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                navigate('/account/settings', {
                                    state: {
                                        from: cleanUsername
                                            ? `/@${encodeURIComponent(cleanUsername)}`
                                            : '/profile',
                                    },
                                });
                            }}
                            aria-label="Account settings"
                            className="absolute top-[max(0.75rem,calc(env(safe-area-inset-top)+0.75rem))] right-3 w-10 h-10 rounded-full bg-slate-900/50 hover:bg-slate-900/70 text-white backdrop-blur flex items-center justify-center transition z-10 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                        >
                            <SettingsIcon className="w-5 h-5" />
                        </button>
                    )}
                </div>

                <div className="px-3 -mt-10 relative z-10 flex items-end justify-between gap-3">
                    <div className="flex items-end gap-3 min-w-0">
                        <div
                            role={isOwnProfile ? 'button' : undefined}
                            tabIndex={isOwnProfile ? 0 : undefined}
                            aria-label={isOwnProfile ? 'View profile photo' : undefined}
                            onClick={isOwnProfile ? () => setGalleryModal('avatar') : undefined}
                            onKeyDown={
                                isOwnProfile
                                    ? (e) => {
                                          if (e.key === 'Enter' || e.key === ' ') setGalleryModal('avatar');
                                      }
                                    : undefined
                            }
                            className={`relative rounded-full shrink-0 ${
                                isOwnProfile ? 'focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer' : ''
                            }`}
                        >
                            <Avatar
                                src={displayedAvatar}
                                name={profile.fullName}
                                fallback="S"
                                sizeClass="w-20 h-20 text-2xl font-bold border-4 border-slate-50 dark:border-slate-950"
                            />
                        </div>
                    </div>
                    {isOwnProfile && (
                        <div className="flex items-center gap-2 shrink-0">
                            {(profile.role === 'ADMIN' || profile.role === 'MODERATOR') && (
                                <button
                                    type="button"
                                    onClick={() => navigate('/admin')}
                                    aria-label="Open Admin Dashboard"
                                    className="px-3.5 py-1.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70 text-xs font-semibold hover:bg-indigo-100/80 dark:hover:bg-indigo-950/90 transition shrink-0"
                                >
                                    {profile.role === 'ADMIN' ? 'Admin' : 'Moderator'}
                                </button>
                            )}
                            <button
                                onClick={() => navigate('/me/profile/edit')}
                                aria-label="Edit Profile"
                                title="Edit Profile"
                                className="px-4 py-1.5 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                            >
                                Edit Profile
                            </button>
                        </div>
                    )}
                </div>

                <div className="px-3 pt-1 space-y-1">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                        {profile.fullName}
                    </h2>
                    {profile.bio && (
                        <p className="pt-0.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">
                            {profile.bio}
                        </p>
                    )}
                    {(profile.course || profile.department || profile.startingYear || profile.passingOutYear) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {profile.course && <span>{profile.course}</span>}
                        {profile.course && profile.department && <span>·</span>}
                        {profile.department && <span>{profile.department}</span>}
                        {(profile.startingYear || profile.passingOutYear) && (
                            <>
                                <span>·</span>
                                <span>
                                    {profile.startingYear || '?'}–{profile.passingOutYear || '?'}
                                </span>
                            </>
                        )}
                    </div>
                    )}
                </div>
            </div>

            <div role="tablist" aria-label="Profile sections" className="relative flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-2">
                {(
                    [
                        { key: 'POSTS', label: 'Feed', Icon: PostIcon, ActiveIcon: PostActiveIcon },
                        { key: 'UPLOADS', label: 'Academics', Icon: Book2LinearIcon, ActiveIcon: Book2BoldIcon },
                        ...(isOwnProfile
                            ? [
                                  { key: 'BOOKMARKS', label: 'Bookmarks', Icon: BookmarkLinearIcon, ActiveIcon: BookmarkBoldIcon },
                                  { key: 'ACTIVITIES', label: 'Activities', Icon: HistoryLinearIcon, ActiveIcon: HistoryBoldIcon },
                              ]
                            : []),
                    ] as const
                ).map((tab) => {
                    const active = activeSection === tab.key;
                    const TabIcon = active ? tab.ActiveIcon : tab.Icon;
                    return (
                        <button
                            key={tab.key}
                            ref={(el) => {
                                tabRefs.current[tab.key] = el;
                            }}
                            type="button"
                            role="tab"
                            aria-label={tab.label}
                            aria-selected={active}
                            onClick={() => setActiveSection(tab.key as ProfileSection)}
                            className={`min-h-[40px] py-2 px-1 inline-flex items-center text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-250 ${
                                active
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                        >
                            <TabIcon className="w-5 h-5 shrink-0" />
                            <span
                                className={`grid transition-[grid-template-columns,opacity,margin] duration-250 ease-out ${
                                    active
                                        ? 'grid-cols-[1fr] opacity-100 ml-1.5'
                                        : 'grid-cols-[0fr] opacity-0 ml-0'
                                }`}
                            >
                                <span className="overflow-hidden">{tab.label}</span>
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

            {activeSection === 'POSTS' ? (
                profile.myPosts.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        {isOwnProfile ? 'No posts yet.' : 'No posts yet.'}
                    </div>
                ) : (
                    <div>
                        {profile.myPosts.map((post) => (
                            <PostCard
                                key={post.id}
                                post={post}
                                onToggleLike={() => handleToggleLike(post.id)}
                                onResolve={() => handleResolvePost(post.id)}
                                onDelete={() => handleDeletePost(post.id)}
                                onPostUpdated={(updated) =>
                                    setProfile((prev) =>
                                        prev
                                            ? {
                                                  ...prev,
                                                  myPosts: prev.myPosts.map((p) =>
                                                      p.id === updated.id ? updated : p
                                                  ),
                                              }
                                            : prev
                                    )
                                }
                                onCommentAdded={() =>
                                    setProfile((prev) =>
                                        prev
                                            ? {
                                                  ...prev,
                                                  myPosts: prev.myPosts.map((p) =>
                                                      p.id === post.id
                                                          ? { ...p, commentCount: p.commentCount + 1 }
                                                          : p
                                                  ),
                                              }
                                            : prev
                                    )
                                }
                            />
                        ))}
                    </div>
                )
            ) : isOwnProfile && activeSection === 'ACTIVITIES' ? (
                activityPosts.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                        No activity yet.
                    </div>
                ) : (
                    <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                        {activityPosts.map((act) => (
                            <div key={act.id} className="py-2.5 px-3 space-y-0">
                                {act.post ? (
                                    <div
                                        onClick={() => act.post && navigate(`/posts/${act.post.id}`)}
                                        className="flex gap-3 cursor-pointer"
                                    >
                                        <div className="flex flex-col items-center shrink-0">
                                            <Avatar
                                                src={act.post.authorAvatarUrl}
                                                name={act.post.authorName}
                                                sizeClass="w-8 h-8 text-xs font-semibold"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (act.post?.authorId) navigate(`/profile/${act.post.authorId}`);
                                                }}
                                            />
                                            <div className="w-px flex-1 bg-slate-200 dark:bg-slate-800 my-1 min-h-[14px]" />
                                        </div>
                                        <div className="min-w-0 flex-1 pb-2">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (act.post?.authorId) navigate(`/profile/${act.post.authorId}`);
                                                }}
                                                className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline"
                                            >
                                                {act.post.authorName}
                                            </button>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                                                {act.post.title || act.post.content}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-xs text-slate-400 pb-2">Post unavailable</p>
                                )}

                                {act.parentComment && (
                                    <div
                                        onClick={() => act.post && act.parentComment && navigate(`/posts/${act.post.id}#comment-${act.parentComment.id}`)}
                                        className="flex gap-3 cursor-pointer"
                                    >
                                        <div className="flex flex-col items-center shrink-0">
                                            <Avatar
                                                src={act.parentComment.authorAvatarUrl}
                                                name={act.parentComment.authorName}
                                                sizeClass="w-8 h-8 text-xs font-semibold"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (act.parentComment?.authorId) navigate(`/profile/${act.parentComment.authorId}`);
                                                }}
                                            />
                                            <div className="w-px flex-1 bg-slate-200 dark:bg-slate-800 my-1 min-h-[14px]" />
                                        </div>
                                        <div className="min-w-0 flex-1 pb-2">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (act.parentComment?.authorId) navigate(`/profile/${act.parentComment.authorId}`);
                                                }}
                                                className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline"
                                            >
                                                {act.parentComment.authorName}
                                            </button>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                                                {act.parentComment.content}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                <div
                                    onClick={() => act.post && navigate(`/posts/${act.post.id}#comment-${act.id}`)}
                                    className="flex gap-3 cursor-pointer"
                                >
                                    <Avatar
                                        src={act.authorAvatarUrl}
                                        name={act.authorName}
                                        sizeClass="w-8 h-8 text-xs font-bold"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (act.authorId) navigate(`/profile/${act.authorId}`);
                                        }}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                            {act.authorName}
                                        </span>
                                        <p className="text-sm text-slate-800 dark:text-slate-200 mt-0.5">
                                            {act.replyToName && (
                                                <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mr-1.5">
                                                    @{act.replyToName}
                                                </span>
                                            )}
                                            {act.content}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )
            ) : isOwnProfile && activeSection === 'BOOKMARKS' ? (
                bookmarkedPosts.length === 0 && bookmarkedComments.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                        No bookmarks yet.
                    </div>
                ) : (
                    <div className="space-y-4">
                        {bookmarkedPosts.map((post) => (
                            <PostCard
                                key={post.id}
                                post={post}
                                onToggleLike={() => handleToggleLike(post.id)}
                                onResolve={() => handleResolvePost(post.id)}
                                onDelete={() => handleDeletePost(post.id)}
                                onPostUpdated={fetchProfile}
                                onCommentAdded={fetchProfile}
                                onCommentDeleted={fetchProfile}
                            />
                        ))}
                        {bookmarkedComments.length > 0 && (
                            <div className="space-y-2.5 pt-2">
                                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
                                    Saved comments & replies
                                </div>
                                {bookmarkedComments.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() =>
                                            navigate(`/posts/${item.postPublicId || item.postId}#comment-${item.id}`)
                                        }
                                        className="w-full text-left p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition space-y-1"
                                    >
                                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                                            <span className="font-medium text-slate-700 dark:text-slate-200">
                                                {item.authorName}
                                                {item.authorUsername ? ` @${item.authorUsername}` : ''}
                                            </span>
                                            <span>{item.isReply ? 'Reply' : 'Comment'}</span>
                                        </div>
                                        <p className="text-sm text-slate-800 dark:text-slate-200 line-clamp-3">
                                            {item.content}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )
            ) : profile.myResources.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    You haven&apos;t uploaded any PYQs, notes, or syllabi yet.
                </div>
            ) : (
                <div className="space-y-3">
                    {profile.myResources.map((doc) => (
                        <ResourceCard
                            key={doc.id}
                            doc={doc}
                            onDelete={() => handleDeleteResource(doc.id)}
                        />
                    ))}
                </div>
            )}

            <Suspense fallback={null}>
                <ImageGalleryModal
                    isOpen={galleryModal !== null}
                    onClose={() => setGalleryModal(null)}
                    imageUrl={galleryModal === 'banner' ? bannerPreview : avatarPreview}
                    type={galleryModal === 'banner' ? 'banner' : 'avatar'}
                    canEdit={isOwnProfile}
                    onSave={(newUrl) => {
                        if (galleryModal === 'banner') {
                            setBannerPreview(newUrl);
                            persistUserImage('bannerImageUrl', newUrl);
                        } else {
                            setAvatarFailed(false);
                            setAvatarPreview(newUrl);
                            persistUserImage('profilePictureUrl', newUrl);
                        }
                    }}
                    onRemove={() => {
                        if (galleryModal === 'banner') {
                            setBannerPreview('');
                            persistUserImage('bannerImageUrl', '');
                        } else {
                            setAvatarPreview('');
                            persistUserImage('profilePictureUrl', '');
                        }
                    }}
                />
            </Suspense>

            <ConfirmModal
                isOpen={Boolean(pendingDelete)}
                title={pendingDelete?.type === 'post' ? 'Delete this post?' : 'Delete this document?'}
                message="This action cannot be undone."
                cancelLabel={pendingDelete?.type === 'post' ? 'Keep post' : 'Keep document'}
                confirmLabel={pendingDelete?.type === 'post' ? 'Delete post' : 'Delete document'}
                destructive
                loading={deleting}
                onCancel={() => setPendingDelete(null)}
                onConfirm={confirmPendingDelete}
            />
        </div>
    );
}
