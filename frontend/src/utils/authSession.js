import { clearFeedCache } from './feedCache';

const USER_SCOPED_KEYS = [
    'token',
    'user',
    'bookmarkedPosts',
    'likedResources',
    'bookmarkedResources',
    'userPreferences',
    'userPrefs',
    'userPrivacy',
];

export function clearAuthSession() {
    clearFeedCache();
    for (const key of USER_SCOPED_KEYS) {
        localStorage.removeItem(key);
    }
    window.dispatchEvent(new Event('user-updated'));
}

export function setAuthSession(authData) {
    clearAuthSession();
    if (authData?.token) {
        localStorage.setItem('token', authData.token);
    }
    localStorage.setItem('user', JSON.stringify(authData));
    window.dispatchEvent(new Event('user-updated'));
}
