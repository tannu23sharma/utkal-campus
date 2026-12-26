const AVATAR_PALETTE = [
    'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
    'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
    'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950 dark:text-fuchsia-300',
    'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
    'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
    'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
    'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
    'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
    'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
    'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
];

const FALLBACK_AVATAR_COLOR =
    'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

export function getInitials(name, fallback = 'U') {
    const words = typeof name === 'string' ? name.trim().split(/\s+/).filter(Boolean) : [];
    if (words.length === 0) return fallback;
    if (words.length === 1) return words[0].charAt(0).toUpperCase();
    return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
}

export function getAvatarColor(name) {
    const normalized = typeof name === 'string' ? name.trim().toLowerCase() : '';
    if (!normalized) return FALLBACK_AVATAR_COLOR;

    let hash = 2166136261;
    for (let i = 0; i < normalized.length; i++) {
        hash ^= normalized.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return AVATAR_PALETTE[(hash >>> 0) % AVATAR_PALETTE.length];
}
