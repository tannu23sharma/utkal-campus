import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import DepartmentSelect from '../components/DepartmentSelect';

const isValidHttpUrl = (val) => {
    if (!val.trim()) return true;
    try {
        const u = new URL(val.trim());
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
        return false;
    }
};

export default function EditProfile() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const [email, setEmail] = useState('');
    const [fullName, setFullName] = useState('');
    const [department, setDepartment] = useState('Computer Science & Applications');
    const [bio, setBio] = useState('');
    const [linkedin, setLinkedin] = useState('');
    const [instagram, setInstagram] = useState('');
    const [twitter, setTwitter] = useState('');
    const [website, setWebsite] = useState('');

    useEffect(() => {
        const load = async () => {
            try {
                const { data } = await api.get('/profile');
                const stored = JSON.parse(localStorage.getItem('user') || '{}');
                setEmail(data.email || stored.email || '');
                setFullName(data.fullName || '');
                setDepartment(data.department || 'Computer Science & Applications');
                setBio(stored.bio || '');
                setLinkedin(stored.linkedin || '');
                setInstagram(stored.instagram || '');
                setTwitter(stored.twitter || '');
                setWebsite(stored.website || '');
            } catch {
                setError('Failed to load profile.');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const handleSave = async (e) => {
        e.preventDefault();
        setError('');
        if (!fullName.trim()) {
            setError('Display name is required.');
            return;
        }
        if (
            !isValidHttpUrl(linkedin) ||
            !isValidHttpUrl(instagram) ||
            !isValidHttpUrl(twitter) ||
            !isValidHttpUrl(website)
        ) {
            setError('Social links must be valid http:// or https:// URLs.');
            return;
        }

        setSaving(true);
        try {
            const { data } = await api.put('/profile', {
                fullName: fullName.trim(),
                department,
            });
            const stored = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem(
                'user',
                JSON.stringify({
                    ...stored,
                    fullName: data.fullName,
                    department: data.department,
                    bio: bio.trim(),
                    linkedin: linkedin.trim(),
                    instagram: instagram.trim(),
                    twitter: twitter.trim(),
                    website: website.trim(),
                })
            );
            navigate('/profile');
        } catch {
            setError('Failed to update profile.');
        } finally {
            setSaving(false);
        }
    };

    const inputClass =
        'w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <form onSubmit={handleSave} className="max-w-2xl mx-auto min-h-screen flex flex-col">
                <header className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
                    <button
                        type="button"
                        onClick={() => navigate('/profile')}
                        aria-label="Back to Profile"
                        className="p-2 -ml-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                            <path d="m15 18-6-6 6-6" />
                        </svg>
                    </button>
                    <span className="text-sm font-semibold">Edit Profile</span>
                    <button
                        type="submit"
                        disabled={saving || loading}
                        className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-full transition"
                    >
                        {saving ? 'Saving...' : 'Save'}
                    </button>
                </header>

                {loading ? (
                    <div className="p-4 space-y-4 animate-pulse">
                        <div className="w-16 h-16 rounded-full bg-slate-200 dark:bg-slate-800" />
                        <div className="h-10 rounded-lg bg-slate-200 dark:bg-slate-800" />
                        <div className="h-10 rounded-lg bg-slate-200 dark:bg-slate-800" />
                        <div className="h-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
                    </div>
                ) : (
                    <div className="p-4 space-y-5">
                        {error && (
                            <div className="p-3 text-xs bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 rounded-lg">
                                {error}
                            </div>
                        )}

                        {/* Identity */}
                        <div className="space-y-3">
                            <input
                                type="text"
                                required
                                placeholder="Display Name"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                className={inputClass}
                            />
                            <DepartmentSelect
                                value={department}
                                onChange={(e) => setDepartment(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        {/* Short Bio */}
                        <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                <span>Bio</span>
                                <span>{bio.length}/160</span>
                            </div>
                            <textarea
                                rows={3}
                                maxLength={160}
                                placeholder="Write a short bio..."
                                value={bio}
                                onChange={(e) => setBio(e.target.value)}
                                className={`${inputClass} resize-none`}
                            />
                        </div>

                        {/* Contact & Social Links */}
                        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                Contact &amp; Social Links
                            </p>
                            <input
                                type="email"
                                value={email}
                                disabled
                                className={`${inputClass} opacity-60 cursor-not-allowed`}
                            />
                            <input
                                type="url"
                                placeholder="LinkedIn URL (https://linkedin.com/in/...)"
                                value={linkedin}
                                onChange={(e) => setLinkedin(e.target.value)}
                                className={inputClass}
                            />
                            <input
                                type="url"
                                placeholder="Instagram URL (https://instagram.com/...)"
                                value={instagram}
                                onChange={(e) => setInstagram(e.target.value)}
                                className={inputClass}
                            />
                            <input
                                type="url"
                                placeholder="Twitter / X URL (https://x.com/...)"
                                value={twitter}
                                onChange={(e) => setTwitter(e.target.value)}
                                className={inputClass}
                            />
                            <input
                                type="url"
                                placeholder="Personal Website (https://...)"
                                value={website}
                                onChange={(e) => setWebsite(e.target.value)}
                                className={inputClass}
                            />
                        </div>
                    </div>
                )}
            </form>
        </div>
    );
}
