import api from '../api/axios';

export async function reportPost(postId) {
    const reason = window.prompt('Why are you reporting this post?')?.trim();
    if (!reason) return;
    try {
        await api.post(`/posts/${postId}/report`, { reason: reason.slice(0, 500) });
        alert('Post reported. Thank you.');
    } catch {
        alert('Could not send the report. Please try again.');
    }
}