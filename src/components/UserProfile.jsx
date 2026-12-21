import { useEffect, useState } from 'react';
import api from '../api/axios';
import PostCard from './PostCard';
import ResourceCard from './ResourceCard';
import { SEMESTERS } from '../constants/departments';
import DepartmentSelect from './DepartmentSelect';

export default function UserProfile() {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeSection, setActiveSection] = useState('POSTS'); // 'POSTS' | 'UPLOADS'

    // Edit mode state
    const [editing, setEditing] = useState(false);
    const [fullName, setFullName] = useState('');
    const [department, setDepartment] = useState('Computer Science & Applications');
    const [semester, setSemester] = useState(1);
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

            // Keep localStorage user display name in sync
            const stored = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem('user', JSON.stringify({ ...stored, fullName: data.fullName }));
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
        return <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-10">Loading profile...</p>;
    }

    if (!profile) return null;

    const inputClass =
        'w-full px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-lg text-sm';

    return (
        <div className="space-y-6">
            {/* 1. Profile Header & Edit Card */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                {!editing ? (
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                                    {profile.fullName}
                                </h2>
                                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                  {profile.role}
                </span>
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400">{profile.email}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                                Department: <strong className="text-slate-700 dark:text-slate-200">{profile.department || 'Not set'}</strong> •{' '}
                                Semester: <strong className="text-slate-700 dark:text-slate-200">{profile.semester || 'Not set'}</strong>
                            </p>
                        </div>

                        <button
                            onClick={() => {
                                setMessage('');
                                setEditing(true);
                            }}
                            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                            Edit Profile
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSaveProfile} className="space-y-4">
                        <h3 className="font-semibold text-slate-900 dark:text-slate-100">Edit Student Details</h3>
                        <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Full Name"
                            className={inputClass}
                        />
                        <div className="grid grid-cols-2 gap-3">
                            <DepartmentSelect
                                value={department}
                                onChange={(e) => setDepartment(e.target.value)}
                                className={inputClass}
                            />
                            <select value={semester} onChange={(e) => setSemester(e.target.value)} className={inputClass}>
                                {SEMESTERS.map((s) => <option key={s} value={s}>Semester {s}</option>)}
                            </select>
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={saving}
                                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg"
                            >
                                {saving ? 'Saving...' : 'Save Changes'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setEditing(false)}
                                className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-300"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                )}

                {message && (
                    <p className="mt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">{message}</p>
                )}
            </div>

            {/* 2. Sub-Tabs: My Posts vs My Uploads */}
            <div className="flex gap-2 bg-white dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <button
                    onClick={() => setActiveSection('POSTS')}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                        activeSection === 'POSTS'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                    My Posts ({profile.myPosts.length})
                </button>
                <button
                    onClick={() => setActiveSection('UPLOADS')}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                        activeSection === 'UPLOADS'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                >
                    My Uploads ({profile.myResources.length})
                </button>
            </div>

            {/* 3. Tab Content */}
            {activeSection === 'POSTS' ? (
                profile.myPosts.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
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
            ) : profile.myResources.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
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
        </div>
    );
}
