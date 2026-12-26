import api from '../api/axios';

export const setBookmark = (id, on) =>
    (on ? api.post(`/posts/${id}/bookmark`) : api.delete(`/posts/${id}/bookmark`)).catch(() => {});

export const syncBookmarks = () =>
    api.get('/posts/bookmarks')
        .then(({ data }) => localStorage.setItem('bookmarkedPosts', JSON.stringify(data.map((p) => p.id))))
        .catch(() => {});