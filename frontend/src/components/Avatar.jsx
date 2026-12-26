import { useState } from 'react';
import { getAvatarColor, getInitials } from '../utils/avatar';

function resolveAvatarUrl(src) {
    if (!src || typeof src !== 'string') return '';
    const trimmed = src.trim();
    if (!trimmed) return '';
    return trimmed.replace(/^https?:\/\/localhost:8080/, '');
}

/**
 * Shared circular avatar that renders a user's photo first (if available and not broken)
 * and falls back to deterministic name-hash initials.
 */
export default function Avatar({
    src,
    name,
    fallback = 'U',
    sizeClass = 'w-9 h-9 text-xs font-semibold',
    className = '',
    onClick,
    ariaLabel,
}) {
    const resolvedSrc = resolveAvatarUrl(src);
    const [failedSrc, setFailedSrc] = useState('');
    const showImage = Boolean(resolvedSrc) && failedSrc !== resolvedSrc;
    const colorClass = showImage ? 'bg-slate-200 dark:bg-slate-800' : getAvatarColor(name);

    const content = showImage ? (
        <img
            src={resolvedSrc}
            alt={name || 'User'}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(resolvedSrc)}
            className="w-full h-full object-cover"
        />
    ) : (
        getInitials(name, fallback)
    );

    const baseClasses = `rounded-full overflow-hidden flex items-center justify-center shrink-0 ${sizeClass} ${colorClass} ${className}`;

    if (onClick) {
        return (
            <button
                type="button"
                onClick={onClick}
                aria-label={ariaLabel || (name ? `View ${name}'s profile` : 'View profile')}
                className={`${baseClasses} hover:opacity-85 transition`}
            >
                {content}
            </button>
        );
    }

    return <div className={baseClasses}>{content}</div>;
}
