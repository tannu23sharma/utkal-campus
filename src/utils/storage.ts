export function readStorageJson<T = any>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw === 'undefined' || raw === 'null') {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return (parsed ?? fallback) as T;
  } catch (err) {
    console.error(`[storage] Failed to parse localStorage key "${key}":`, err);
    return fallback;
  }
}
