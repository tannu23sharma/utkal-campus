const feedCache = new Map();

export function getFeedCache(key) {
    return feedCache.get(key) || null;
}

export function setFeedCache(key, patch) {
    const prev = feedCache.get(key) || {};
    feedCache.set(key, { ...prev, ...patch, updatedAt: Date.now() });
}

export function clearFeedCache() {
    feedCache.clear();
}
