import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import ThemeToggle from './ThemeToggle';
import PostCard from './PostCard';
import ResourceCard from './ResourceCard';
import { SEMESTERS } from '../constants/departments';
import DepartmentSelect from './DepartmentSelect';
import { ProfileSkeleton } from './Skeletons';

const ImageGalleryModal = lazy(() => import('./ImageGalleryModal'));

export default function UserProfile() {
    const navigate = useNavigate();
    const [profile, setProfile] = useState(null);
    const [bookmarkedPosts, setBookmarkedPosts] = useState([]);
    const [activityPosts, setActivityPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeSection, setActiveSection] = useState('POSTS'); // 'POSTS' | 'UPLOADS' | 'BOOKMARKS' | 'ACTIVITIES'

    // Edit mode state
    const [editing, setEditing] = useState(false);
    const [fullName, setFullName] = useState('');
    const [department, setDepartment] = useState('Computer Science & Applications');
    const [semester, setSemester] = useState(1);
    const [avatarPreview, setAvatarPreview] = useState(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        return stored.profilePictureUrl || '';
    });
    const [bannerPreview, setBannerPreview] = useState(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        return stored.bannerImageUrl || '';
    });
    const [galleryModal, setGalleryModal] = useState(null); // null | 'avatar' | 'banner'
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    const fetchProfile = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/profile');
            setProfile(data);
            setFullName(data.fullName);
            setDepartment(data.department || 'Computer Science & Applications');
            setSemester(data.semester || 1);

            const savedIds = JSON.parse(localStorage.getItem('bookmarkedPosts') || '[]');
            const { data: allPosts } = await api.get('/posts', { params: { visibility: 'GLOBAL' } });
            setBookmarkedPosts(savedIds.length > 0 ? allPosts.filter((p) => savedIds.includes(p.id)) : []);

            // Aggregate liked + commented posts (deduplicated)
            const commentedIds = JSON.parse(localStorage.getItem('commentedPosts') || '[]');
            const activityMap = new Map();
            allPosts.forEach((p) => {
                const acts = [];
                if (p.likedByCurrentUser) acts.push('Liked');
                if (commentedIds.includes(p.id)) acts.push('Commented');
                if (acts.length > 0) {
                    activityMap.set(p.id, { ...p, activities: acts });
                }
            });
            setActivityPosts(Array.from(activityMap.values()));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProfile();
    }, []);

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage('');
        try {
            const { data } = await api.put('/profile', {
                fullName,
                department,
                semester: Number(semester),
            });
            setProfile(data);
            setEditing(false);
            setMessage('Profile updated!');

            // Keep localStorage user display name & avatar in sync
            const stored = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem(
                'user',
                JSON.stringify({
                    ...stored,
                    fullName: data.fullName,
                    department: data.department,
                    profilePictureUrl: avatarPreview || undefined,
                })
            );
        } catch {
            setMessage('Failed to update profile.');
        } finally {
            setSaving(false);
        }
    };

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

    const handleDeletePost = async (postId) => {
        if (!window.confirm('Delete this post?')) return;
        await api.delete(`/posts/${postId}`);
        setProfile((prev) => ({
            ...prev,
            myPosts: prev.myPosts.filter((p) => p.id !== postId),
        }));
    };

    const handleDeleteResource = async (resId) => {
        if (!window.confirm('Delete this uploaded document?')) return;
        await api.delete(`/resources/${resId}`);
        setProfile((prev) => ({
            ...prev,
            myResources: prev.myResources.filter((r) => r.id !== resId),
        }));
    };

    if (loading) {
        return <ProfileSkeleton />;
    }

    if (!profile) return null;

    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const isOwnProfile = !storedUser.email || !profile?.email || storedUser.email === profile.email;

    const persistUserImage = (field, value) => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        const updated = { ...stored, [field]: value || undefined };
        if (!value) delete updated[field];
        localStorage.setItem('user', JSON.stringify(updated));
        window.dispatchEvent(new Event('user-updated'));
    };

    const inputClass =
        'w-full px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm';

    return (
        <div className="space-y-5">
            {/* Twitter-style Profile Header */}
            <div className="space-y-2">
                <div
                    role="button"
                    tabIndex={0}
                    aria-label="View background image"
                    onClick={() => setGalleryModal('banner')}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setGalleryModal('banner');
                    }}
                    className="relative -mx-3 sm:-mx-4 -mt-4 sm:-mt-8 h-28 bg-slate-200 dark:bg-slate-800/80 cursor-pointer overflow-hidden group"
                >
                    {bannerPreview && (
                        <img
                            src={bannerPreview}
                            alt="Profile background"
                            className="w-full h-full object-cover"
                        />
                    )}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            window.history.length > 1 ? navigate(-1) : navigate('/');
                        }}
                        aria-label="Back"
                        className="absolute top-3 left-3 p-2 rounded-full bg-black/30 hover:bg-black/50 text-white backdrop-blur-sm transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                            <path d="m15 18-6-6 6-6" />
                        </svg>
                    </button>
                </div>
                <div className="px-3 -mt-10 flex items-end justify-between gap-3">
                    <div className="flex items-end gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setGalleryModal('avatar')}
                            aria-label="View profile photo"
                            className="relative rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer shrink-0"
                        >
                            {avatarPreview && JSON.parse(localStorage.getItem('userPrivacy') || '{"showPhoto":true}').showPhoto ? (
                                <img
                                    src={avatarPreview}
                                    alt={profile.fullName}
                                    className="w-20 h-20 rounded-full object-cover border-4 border-slate-50 dark:border-slate-950"
                                />
                            ) : (
                                <div className="w-20 h-20 rounded-full bg-indigo-100 dark:bg-indigo-950 border-4 border-slate-50 dark:border-slate-950 flex items-center justify-center text-2xl font-bold text-indigo-700 dark:text-indigo-300">
                                    {(profile.fullName || 'S').charAt(0).toUpperCase()}
                                </div>
                            )}
                        </button>
                    </div>
                    <button
                        onClick={() => navigate('/profile/edit')}
                        aria-label="Edit Profile"
                        title="Edit Profile"
                        className="px-4 py-1.5 rounded-full border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
                    >
                        Edit Profile
                    </button>
                </div>

                    <div className="px-3 pt-1 space-y-1.5">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                            {profile.fullName}
                        </h2>
                        {JSON.parse(localStorage.getItem('userPrivacy') || '{"showEmail":true}').showEmail && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {profile.email}
                            </p>
                        )}
                        {(() => {
                            const stored = JSON.parse(localStorage.getItem('user') || '{}');
                            const links = [
                                { label: 'LinkedIn', url: stored.linkedin },
                                { label: 'Instagram', url: stored.instagram },
                                { label: 'Twitter / X', url: stored.twitter },
                                { label: 'Website', url: stored.website },
                            ].filter((l) => l.url);
                            return (
                                <>
                                    {stored.bio && (
                                        <p className="text-sm text-slate-700 dark:text-slate-300 pt-0.5">
                                            {stored.bio}
                                        </p>
                                    )}
                                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-slate-600 dark:text-slate-400">
                                        <span>{profile.department || 'Department not set'}</span>
                                    </div>
                                    {links.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                                            {links.map((l) => (
                                                <a
                                                    key={l.label}
                                                    href={l.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                                                >
                                                    {l.label} ↗
                                                </a>
                                            ))}
                                        </div>
                                    )}
                                </>
                            );
                        })()}
                    </div>
            </div>

            {/* 2. Sub-Tabs: My Posts vs My Uploads */}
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

            {/* 3. Tab Content */}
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
                    <div className="space-y-2">
                        {activityPosts.map((post) => (
                            <div key={post.id}>
                                        <PostCard
                                            post={post}
                                            onToggleLike={() => handleToggleLike(post.id)}
                                            onResolve={() => handleResolve(post.id)}
                                            onDelete={() => handleDeletePost(post.id)}
                                            onCommentAdded={fetchProfile}
                                            onCommentDeleted={fetchProfile}
                                        />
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
                                onResolve={() => handleResolve(post.id)}
                                onDelete={() => handleDeletePost(post.id)}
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
        </div>
    );
}
