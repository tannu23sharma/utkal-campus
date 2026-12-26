import { useNavigate } from 'react-router-dom';
import { profilePath } from '../utils/routes';

/**
 * Normalizes a handle without spaces or PII.
 * Uses the real username when present, otherwise derives a clean lowercase handle from displayName.
 */
function normalizeHandle(username, displayName) {
    if (username && typeof username === 'string') {
        const clean = username.trim().replace(/[^a-zA-Z0-9_.-]/g, '');
        if (clean) return clean;
    }
    const fallback = (displayName || 'utkalstudent')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    return fallback || 'utkalstudent';
}

/**
 * Twitter/X-style inline author row: Display Name · @username · 1d
 * Truncates Display Name and @username cleanly with ellipsis while keeping · timestamp readable.
 */
export default function InlineAuthorRow({
    name,
    username,
    authorId,
    timeText,
    size = 'sm',
}) {
    const navigate = useNavigate();
    const displayName = name || 'Utkal Student';
    const handle = normalizeHandle(username, displayName);
    const hasProfileLink = Boolean(username || authorId);

    const openProfile = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (hasProfileLink) navigate(profilePath(username, authorId));
    };

    const isCompact = size === 'xs';
    const nameClass = isCompact
        ? 'text-xs font-semibold text-slate-900 dark:text-slate-100 truncate min-w-0'
        : 'text-sm font-bold tracking-[-0.011em] text-slate-900 dark:text-slate-100 truncate min-w-0';
    const handleClass = isCompact
        ? 'text-[11px] text-slate-500 dark:text-slate-400 truncate min-w-0 shrink'
        : 'text-xs text-slate-500 dark:text-slate-400 truncate min-w-0 shrink';
    const timeClass = isCompact
        ? 'text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0'
        : 'text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0';

    return (
        <div className="min-w-0 flex-1 overflow-hidden flex items-baseline gap-1 leading-tight">
            {hasProfileLink ? (
                <button
                    type="button"
                    onClick={openProfile}
                    className={`${nameClass} hover:underline text-left`}
                >
                    {displayName}
                </button>
            ) : (
                <span className={nameClass}>{displayName}</span>
            )}

            <span className="text-slate-400 dark:text-slate-500 text-xs shrink-0" aria-hidden="true">
                ·
            </span>

            {username ? (
                <button
                    type="button"
                    onClick={openProfile}
                    className={`${handleClass} hover:underline text-left`}
                >
                    @{handle}
                </button>
            ) : (
                <span className={handleClass}>@{handle}</span>
            )}

            {timeText && (
                <>
                    <span className="text-slate-400 dark:text-slate-500 text-xs shrink-0" aria-hidden="true">
                        ·
                    </span>
                    <span className={timeClass}>{timeText}</span>
                </>
            )}
        </div>
    );
}
