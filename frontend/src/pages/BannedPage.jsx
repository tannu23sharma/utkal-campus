import { useEffect, useState } from 'react';
import api from '../api/axios';

const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.assign('/login');
};

export default function BannedPage() {
    const [status, setStatus] = useState(null);
    const [text, setText] = useState('');
    const [error, setError] = useState('');
    const email = JSON.parse(localStorage.getItem('user') || 'null')?.email;

    useEffect(() => {
        api.get('/appeal')
            .then(({ data }) => (data.banned ? setStatus(data) : window.location.replace('/')))
            .catch(logout);
    }, []);

    const send = async () => {
        try {
            await api.post('/appeal', { text });
            setStatus({ banned: true, sent: true });
        } catch {
            setError('Could not send your appeal.');
        }
    };

    if (!status) return <div className="min-h-dvh bg-slate-50 dark:bg-slate-950" />;

    return (
        <main className="min-h-dvh flex items-center justify-center p-4 bg-gradient-to-b from-rose-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100">
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-xl p-6 space-y-4 text-center">
                <div className="mx-auto w-14 h-14 rounded-full bg-rose-100 dark:bg-rose-950 flex items-center justify-center text-2xl">🚫</div>
                <h1 className="text-xl font-bold">Your account is banned</h1>
                {email && <p className="text-sm text-slate-500 break-all">{email}</p>}

                {status.sent ? (
                    <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 p-3 text-sm">
                        Your appeal has been sent. Please wait for an admin to review it.
                    </p>
                ) : (
                    <>
                        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={5}
                                  placeholder="Explain why you should be unbanned"
                                  className="w-full rounded-xl p-3 text-sm text-left bg-slate-100 dark:bg-slate-800" />
                        <button onClick={send} disabled={!text.trim()}
                                className="w-full rounded-xl py-2.5 text-sm font-semibold bg-indigo-600 text-white disabled:opacity-50">
                            Send appeal
                        </button>
                    </>
                )}
                {error && <p className="text-sm text-rose-600">{error}</p>}
                <button onClick={logout} className="text-sm text-slate-500 underline">Log out</button>
            </div>
        </main>
    );
}