import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import api from '../api/axios';

const btn = 'px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition';
const card = 'rounded-xl p-4 space-y-2 bg-white dark:bg-slate-900 shadow-sm';

export default function ReportsPage() {
    const role = JSON.parse(localStorage.getItem('user') || 'null')?.role;
    const isAdmin = role === 'ADMIN';
    const [tab, setTab] = useState('Reports');
    const [data, setData] = useState({ Reports: [], Hidden: [], Banned: [] });
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');

    const load = async () => {
        try {
            const [r, h, b] = await Promise.all([
                api.get('/moderation/reports'),
                api.get('/moderation/hidden'),
                isAdmin ? api.get('/admin/banned') : { data: [] },
            ]);
            setData({ Reports: r.data, Hidden: h.data, Banned: b.data });
        } catch {
            setMessage('Could not load the page.');
        }
    };

    useEffect(() => { load(); }, []);

    const act = async (path, body) => {
        try {
            await api.post(path, body);
            setMessage('Done.');
            load();
        } catch {
            setMessage('Action failed.');
        }
    };
    const userAction = (action, target = email) => act('/admin/users', { email: target, action });

    if (role !== 'ADMIN' && role !== 'MODERATOR') return <Navigate to="/" replace />;

    const tabs = isAdmin ? ['Reports', 'Hidden', 'Banned', 'Users'] : ['Reports', 'Hidden'];

    return (
        <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
            <main className="max-w-2xl mx-auto p-4 space-y-4">
                <Link to="/" className="text-sm text-indigo-600">← Back to feed</Link>
                <h1 className="text-xl font-bold">Moderation</h1>

                <div className="flex gap-1 p-1 rounded-full bg-slate-200/70 dark:bg-slate-800">
                    {tabs.map((t) => (
                        <button key={t} onClick={() => setTab(t)}
                                className={`flex-1 py-1.5 rounded-full text-sm font-semibold ${tab === t ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : ''}`}>
                            {t}
                        </button>
                    ))}
                </div>
                {message && <p className="text-sm text-indigo-600">{message}</p>}

                {tab !== 'Users' && data[tab].length === 0 && <p className="text-sm text-slate-500">Nothing here.</p>}

                {(tab === 'Reports' || tab === 'Hidden') && data[tab].map((p) => (
                    <div key={p.id ?? p.postId} className={card}>
                        {p.reason && <p className="text-xs font-medium text-rose-600">Reported: {p.reason}</p>}
                        <p className="font-semibold text-sm">{p.title}</p>
                        <p className="text-sm whitespace-pre-wrap break-words">{p.content}</p>
                        <div className="flex gap-2">
                            {tab === 'Reports' ? (
                                <>
                                    <button className={`${btn} bg-slate-500`} onClick={() => act(`/moderation/reports/${p.id}/dismiss`)}>Dismiss</button>
                                    <button className={`${btn} bg-rose-600`} onClick={() => act(`/moderation/posts/${p.postId}/hide`)}>Hide post</button>
                                </>
                            ) : (
                                <button className={`${btn} bg-emerald-600`} onClick={() => act(`/moderation/posts/${p.postId}/restore`)}>Restore</button>
                            )}
                        </div>
                    </div>
                ))}

                {tab === 'Banned' && data.Banned.map((u) => (
                    <div key={u.email} className={`${card} flex items-center justify-between gap-3`}>
                        <div className="min-w-0 text-sm break-words">
                            <p>{u.name} · {u.email}</p>
                            {u.appeal && <p className="mt-1 text-slate-500">Appeal: {u.appeal}</p>}
                        </div>
                        <button className={`${btn} bg-emerald-600`} onClick={() => userAction('unban', u.email)}>Unban</button>
                    </div>
                ))}

                {tab === 'Users' && (
                    <div className={card}>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="User's email"
                               className="w-full rounded-lg px-3 py-2 text-sm bg-slate-100 dark:bg-slate-800" />
                        <div className="flex flex-wrap gap-2">
                            <button className={`${btn} bg-rose-600`} onClick={() => userAction('ban')}>Ban</button>
                            <button className={`${btn} bg-indigo-600`} onClick={() => userAction('makeModerator')}>Make moderator</button>
                            <button className={`${btn} bg-slate-500`} onClick={() => userAction('removeModerator')}>Remove moderator</button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}