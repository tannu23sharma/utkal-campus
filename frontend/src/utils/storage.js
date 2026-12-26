/**
 * Safely parse JSON from localStorage without throwing on malformed or "undefined" values.
 */
export function readStorageJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw || raw === 'undefined' || raw === 'null') {
            return fallback;
        }
        const parsed = JSON.parse(raw);
        return parsed ?? fallback;
    } catch (err) {
        console.error(`[storage] Failed to parse localStorage key "${key}":`, err);
        return fallback;
    }
}
