import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AltArrowLeftLinearIcon, SettingsLinearIcon as SettingsIcon } from '@solar-icons/react';
import { useSmartBack } from '../utils/useSmartBack';
import api from '../api/axios';
import PostCard from './PostCard';
import ResourceCard from './ResourceCard';
import ConfirmModal from './ConfirmModal';
import { ProfileSkeleton } from './Skeletons';

const ImageGalleryModal = lazy(() => import('./ImageGalleryModal'));

export default function UserProfile() {
    const navigate = useNavigate();
    const { userId, username } = useParams();
    const cleanUsername = username ? (username.startsWith('@') ? username.slice(1) : username) : null;
    const goBack = useSmartBack('/#posts');
    const [myUserId, setMyUserId] = useState(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        return stored.id || null;
    });
    const [profile, setProfile] = useState(null);
    const [bookmarkedPosts, setBookmarkedPosts] = useState([]);
    const [activityPosts, setActivityPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeSection, setActiveSection] = useState('POSTS'); // 'POSTS' | 'UPLOADS' | 'BOOKMARKS' | 'ACTIVITIES'

    const [avatarPreview, setAvatarPreview] = useState(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        return stored.profilePictureUrl || '';
    });
    const [bannerPreview, setBannerPreview] = useState(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        return stored.bannerImageUrl || '';
    });
    const [avatarFailed, setAvatarFailed] = useState(false);
    const [galleryModal, setGalleryModal] = useState(null); // null | 'avatar' | 'banner'
    const [error, setError] = useState(null);

    const fetchProfile = async () => {
        setLoading(true);
        setError(null);
        try {
            const endpoint = cleanUsername
                ? `/profile/by-username/${encodeURIComponent(cleanUsername)}`
                : userId
                  ? `/profile/${userId}`
                  : '/profile';
            const { data } = await api.get(endpoint);
            setProfile(data);
            const stored = JSON.parse(localStorage.getItem('user') || '{}');
            const isSelfResponse =
                (!userId && !cleanUsername) ||
                (stored.id && data?.id && String(stored.id) === String(data.id)) ||
                (cleanUsername && stored.username && cleanUsername.toLowerCase() === stored.username.toLowerCase());

            if (isSelfResponse && data?.id) {
                setMyUserId(data.id);
                const nextAvatar = data.profilePictureUrl || stored.profilePictureUrl || '';
                const nextBanner = data.bannerImageUrl || stored.bannerImageUrl || '';
                if (nextAvatar) setAvatarPreview(nextAvatar);
                if (nextBanner) setBannerPreview(nextBanner);
                localStorage.setItem(
                    'user',
                    JSON.stringify({
                        ...stored,
                        id: data.id,
                        username: data.username || stored.username,
                        ...(nextAvatar ? { profilePictureUrl: nextAvatar } : {}),
                        ...(nextBanner ? { bannerImageUrl: nextBanner } : {}),
                    })
                );
            } else if ((userId || cleanUsername) && !myUserId) {
                api.get('/profile').then(({ data: me }) => {
                    if (me?.id) {
                        setMyUserId(me.id);
                        const s = JSON.parse(localStorage.getItem('user') || '{}');
                        const nextAvatar = me.profilePictureUrl || s.profilePictureUrl || '';
                        const nextBanner = me.bannerImageUrl || s.bannerImageUrl || '';
                        if (String(me.id) === String(data?.id)) {
                            if (nextAvatar) setAvatarPreview(nextAvatar);
                            if (nextBanner) setBannerPreview(nextBanner);
                        }
                        localStorage.setItem(
                            'user',
                            JSON.stringify({
                                ...s,
                                id: me.id,
                                username: me.username || s.username,
                                ...(nextAvatar ? { profilePictureUrl: nextAvatar } : {}),
                                ...(nextBanner ? { bannerImageUrl: nextBanner } : {}),
                            })
                        );
                    }
                }).catch(() => {});
            }
            if (isSelfResponse && avatarPreview && !data.profilePictureUrl) {
                api.put('/profile/media', { profilePictureUrl: avatarPreview }).catch(() => {});
            }
            if (isSelfResponse && bannerPreview && !data.bannerImageUrl) {
                api.put('/profile/media', { bannerImageUrl: bannerPreview }).catch(() => {});
            }

            const savedIds = JSON.parse(localStorage.getItem('bookmarkedPosts') || '[]');
            if (!userId && !cleanUsername && savedIds.length > 0) {
                const { data: allPosts } = await api.get('/posts', { params: { visibility: 'GLOBAL' } });
                setBookmarkedPosts(allPosts.filter((p) => savedIds.includes(p.id)));
            } else {
                setBookmarkedPosts([]);
            }

            const { data: actData } = await api.get('/profile/activity');
            setActivityPosts(Array.isArray(actData) ? actData : []);
        } catch (err) {
            setError(err?.response?.status === 404 ? 'User not found.' : 'Failed to load profile.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProfile();
    }, [userId, cleanUsername]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleToggleLike = async (postId) => {
        const { data } = await api.post(`/posts/${postId}/like`);
        setProfile((prev) => ({
            ...prev,
            myPosts: prev.myPosts.map((p) =>
                p.id === postId ? { ...p, likedByCurrentUser: data.liked, likeCount: data.likeCount } : p
            ),
        }));
    };

    const handleResolvePost = async (postId) => {
        const { data } = await api.patch(`/posts/${postId}/resolve`);
        setProfile((prev) => ({
            ...prev,
            myPosts: prev.myPosts.map((p) => (p.id === postId ? data : p)),
        }));
    };

    const [pendingDelete, setPendingDelete] = useState(null); // { type: 'post' | 'resource', id }
    const [deleting, setDeleting] = useState(false);

    const handleDeletePost = (postId) => {
        setPendingDelete({ type: 'post', id: postId });
    };

    const handleDeleteResource = (resId) => {
        setPendingDelete({ type: 'resource', id: resId });
    };

    const confirmPendingDelete = async () => {
        if (!pendingDelete) return;
        setDeleting(true);
        try {
            if (pendingDelete.type === 'post') {
                await api.delete(`/posts/${pendingDelete.id}`);
                setProfile((prev) => ({
                    ...prev,
                    myPosts: prev.myPosts.filter((p) => p.id !== pendingDelete.id),
                }));
            } else {
                await api.delete(`/resources/${pendingDelete.id}`);
                setProfile((prev) => ({
                    ...prev,
                    myResources: prev.myResources.filter((r) => r.id !== pendingDelete.id),
                }));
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

    const persistUserImage = async (field, value) => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        const updated = { ...stored, [field]: value || undefined };
        if (!value) delete updated[field];
        localStorage.setItem('user', JSON.stringify(updated));
        window.dispatchEvent(new Event('user-updated'));
        try {
            await api.put('/profile/media', { [field]: value || '' });
        } catch {
            // Keep local preview if offline
        }
    };
    return (
        <div className="space-y-5">
            {/* Profile Header */}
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
                    className={`relative -mx-3 sm:-mx-4 -mt-4 sm:-mt-8 h-28 bg-slate-200 dark:bg-slate-800/80 overflow-hidden group ${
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
                            (userId || cleanUsername) ? goBack() : navigate('/#posts', { replace: true });
                        }}
                        aria-label="Back"
                        className="absolute top-3 left-3 w-10 h-10 rounded-full bg-slate-900/50 hover:bg-slate-900/70 text-white backdrop-blur flex items-center justify-center transition z-10"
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
                            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-slate-900/50 hover:bg-slate-900/70 text-white backdrop-blur flex items-center justify-center transition z-10"
                        >
                            <SettingsIcon className="w-5 h-5" />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            (userId || cleanUsername) ? goBack() : navigate('/#posts', { replace: true });
                        }}
                        aria-label="Back"
                        className="absolute top-3 left-3 p-2 rounded-full bg-black/30 hover:bg-black/50 text-white backdrop-blur-sm transition"
                    >
                        <AltArrowLeftLinearIcon className="w-5 h-5" />
                    </button>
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
                            {displayedAvatar &&
                            !avatarFailed &&
                            (!isOwnProfile ||
                                JSON.parse(localStorage.getItem('userPrivacy') || '{}').showPhoto !== false) ? (
                                <img
                                    src={displayedAvatar}
                                    alt={profile.fullName}
                                    referrerPolicy="no-referrer"
                                    onError={() => setAvatarFailed(true)}
                                    className="w-20 h-20 rounded-full object-cover border-4 border-slate-50 dark:border-slate-950"
                                />
                            ) : (
                                <div className="w-20 h-20 rounded-full bg-indigo-100 dark:bg-indigo-950 border-4 border-slate-50 dark:border-slate-950 flex items-center justify-center text-2xl font-bold text-indigo-700 dark:text-indigo-300">
                                    {(profile.fullName || 'S').charAt(0).toUpperCase()}
                                </div>
                            )}
                        </div>
                    </div>
                    {isOwnProfile && (
                        <button
                            onClick={() => navigate('/me/profile/edit')}
                            aria-label="Edit Profile"
                            title="Edit Profile"
                            className="px-4 py-1.5 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                        >
                            Edit Profile
                        </button>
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
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {profile.course && (
                            <>
                                <span>{profile.course}</span>
                                <span>·</span>
                            </>
                        )}
                        <span>{profile.department || 'Department not set'}</span>
                        {(profile.startingYear || profile.passingOutYear) && (
                            <>
                                <span>·</span>
                                <span>
                                    {profile.startingYear || '?'}–{profile.passingOutYear || '?'}
                                </span>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Sub-Tabs */}
            <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800">
                {[
                    { key: 'POSTS', label: 'Posts' },
                    { key: 'UPLOADS', label: 'Uploads' },
                    { key: 'BOOKMARKS', label: 'Bookmarks' },
                    { key: 'ACTIVITIES', label: 'Activities' },
                ].map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveSection(tab.key)}
                        className={`w-full py-2.5 text-center text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap ${
                            activeSection === tab.key
                                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeSection === 'POSTS' ? (
                profile.myPosts.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        You haven&apos;t created any posts yet.
                    </div>
                ) : (
                    <div className="space-y-4">
                        {profile.myPosts.map((post) => (
                            <PostCard
                                key={post.id}
                                post={post}
                                onToggleLike={() => handleToggleLike(post.id)}
                                onResolve={() => handleResolvePost(post.id)}
                                onDelete={() => handleDeletePost(post.id)}
                                onPostUpdated={(updated) =>
                                    setProfile((prev) => ({
                                        ...prev,
                                        myPosts: prev.myPosts.map((p) => (p.id === updated.id ? updated : p)),
                                    }))
                                }
                                onCommentAdded={() =>
                                    setProfile((prev) => ({
                                        ...prev,
                                        myPosts: prev.myPosts.map((p) =>
                                            p.id === post.id ? { ...p, commentCount: p.commentCount + 1 } : p
                                        ),
                                    }))
                                }
                            />
                        ))}
                    </div>
                )
            ) : activeSection === 'ACTIVITIES' ? (
                activityPosts.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                        No activity yet.
                    </div>
                ) : (
                    <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                        {activityPosts.map((act) => (
                            <div key={act.id} className="py-4 px-3 space-y-0">
                                {/* 1. Main Post */}
                                {act.post ? (
                                    <div
                                        onClick={() => navigate(`/posts/${act.post.id}`)}
                                        className="flex gap-3 cursor-pointer"
                                    >
                                        <div className="flex flex-col items-center shrink-0">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (act.post.authorId) navigate(`/profile/${act.post.authorId}`);
                                                }}
                                                className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center"
                                            >
                                                {(act.post.authorName || 'U').charAt(0).toUpperCase()}
                                            </button>
                                            <div className="w-px flex-1 bg-slate-200 dark:bg-slate-800 my-1 min-h-[14px]" />
                                        </div>
                                        <div className="min-w-0 flex-1 pb-2">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (act.post.authorId) navigate(`/profile/${act.post.authorId}`);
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

                                {/* 2. Parent Comment (if reply) */}
                                {act.parentComment && (
                                    <div
                                        onClick={() => act.post && navigate(`/posts/${act.post.id}#comment-${act.parentComment.id}`)}
                                        className="flex gap-3 cursor-pointer"
                                    >
                                        <div className="flex flex-col items-center shrink-0">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (act.parentComment.authorId) navigate(`/profile/${act.parentComment.authorId}`);
                                                }}
                                                className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center"
                                            >
                                                {(act.parentComment.authorName || 'U').charAt(0).toUpperCase()}
                                            </button>
                                            <div className="w-px flex-1 bg-slate-200 dark:bg-slate-800 my-1 min-h-[14px]" />
                                        </div>
                                        <div className="min-w-0 flex-1 pb-2">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (act.parentComment.authorId) navigate(`/profile/${act.parentComment.authorId}`);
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

                                {/* 3. My Comment */}
                                <div
                                    onClick={() => act.post && navigate(`/posts/${act.post.id}#comment-${act.id}`)}
                                    className="flex gap-3 cursor-pointer"
                                >
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (act.authorId) navigate(`/profile/${act.authorId}`);
                                        }}
                                        className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center shrink-0"
                                    >
                                        {(act.authorName || 'U').charAt(0).toUpperCase()}
                                    </button>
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
            ) : activeSection === 'BOOKMARKS' ? (
                bookmarkedPosts.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                        No bookmarked posts yet.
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
