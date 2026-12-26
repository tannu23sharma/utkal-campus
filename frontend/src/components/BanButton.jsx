import { useEffect, useState } from 'react';
import api from '../api/axios';

export default function BanButton({ userId }) {
    const [banned, setBanned] = useState(null);

    useEffect(() => {
        api.get(`/admin/users/${userId}`).then(({ data }) => setBanned(data.banned)).catch(() => {});
    }, [userId]);

    const toggle = async () => {
        if (!window.confirm(`${banned ? 'Unban' : 'Ban'} this user?`)) return;
        try {
            await api.post('/admin/users', { userId: String(userId), action: banned ? 'unban' : 'ban' });
            setBanned(!banned);
        } catch {
            alert('Action failed. Admins cannot be banned.');
        }
    };

    if (banned === null) return null;
    return (
        <button type="button" onClick={toggle} className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${banned ? 'bg-emerald-600' : 'bg-rose-600'}`}>
            {banned ? 'Unban user' : 'Ban user'}
        </button>
    );
}