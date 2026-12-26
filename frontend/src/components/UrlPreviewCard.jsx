import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { extractFirstUrl } from '../utils/extractFirstUrl';

const previewCache = new Map();

function getFallbackMeta(rawUrl) {
    try {
        const u = new URL(rawUrl);
        const domain = u.hostname.replace(/^www\./, '');
        const path = `${u.pathname === '/' ? '' : u.pathname}${u.search}`;
        return {
            url: rawUrl,
            domain,
            title: path ? `${domain}${path}` : domain,
            description: null,
            image: null,
            isFallback: true,
        };
    } catch {
        return {
            url: rawUrl,
            domain: rawUrl,
            title: rawUrl,
            description: null,
            image: null,
            isFallback: true,
        };
    }
}

export default function UrlPreviewCard({ text, url: explicitUrl, debounceMs = 0, className = '' }) {
    const firstUrl = useMemo(
        () => (explicitUrl !== undefined ? explicitUrl : extractFirstUrl(text)),
        [explicitUrl, text]
    );
    const [fetched, setFetched] = useState({ url: null, data: null });
    const [brokenImgUrl, setBrokenImgUrl] = useState(null);

    useEffect(() => {
        if (!firstUrl || previewCache.has(firstUrl)) return;

        let cancelled = false;
        const timer = setTimeout(() => {
            api.get('/link-preview', { params: { url: firstUrl } })
                .then(({ data }) => {
                    if (cancelled) return;
                    const valid =
                        data && !data.unavailable && (data.title || data.description || data.image)
                            ? data
                            : getFallbackMeta(firstUrl);
                    previewCache.set(firstUrl, valid);
                    setFetched({ url: firstUrl, data: valid });
                })
                .catch(() => {
                    if (cancelled) return;
                    const fallback = getFallbackMeta(firstUrl);
                    previewCache.set(firstUrl, fallback);
                    setFetched({ url: firstUrl, data: fallback });
                });
        }, debounceMs);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [firstUrl, debounceMs]);

    if (!firstUrl) return null;

    const cached = previewCache.has(firstUrl)
        ? previewCache.get(firstUrl)
        : fetched.url === firstUrl
          ? fetched.data
          : null;

    const preview = cached || getFallbackMeta(firstUrl);
    const showImage = Boolean(preview.image) && brokenImgUrl !== preview.image;
    const isFallbackCard = preview.isFallback || (!preview.image && !preview.description && preview.title === preview.domain);

    if (isFallbackCard) {
        return (
            <a
                href={preview.url || firstUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className={`mt-2 flex items-center gap-3 p-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800/70 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition overflow-hidden ${className}`}
            >
                <div className="w-11 h-11 rounded-xl bg-neutral-200/80 dark:bg-neutral-700/70 text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M2 12h20" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                    </svg>
                </div>
                <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate">
                        {preview.domain}
                    </p>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {preview.title || firstUrl}
                    </p>
                </div>
            </a>
        );
    }

    return (
        <a
            href={preview.url || firstUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`block mt-2 rounded-2xl bg-neutral-100 dark:bg-neutral-800/70 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 transition overflow-hidden ${className}`}
        >
            {showImage && (
                <div className="w-full aspect-[1.91/1] max-h-64 bg-neutral-200/70 dark:bg-neutral-800 overflow-hidden">
                    <img
                        src={preview.image}
                        alt={preview.title || preview.domain || 'Link preview'}
                        onError={() => setBrokenImgUrl(preview.image)}
                        className="w-full h-full object-cover"
                        loading="lazy"
                    />
                </div>
            )}
            <div className="p-3 space-y-0.5">
                {preview.domain && (
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate">
                        {preview.domain}
                    </p>
                )}
                {preview.title && (
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                        {preview.title}
                    </p>
                )}
                {preview.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {preview.description}
                    </p>
                )}
            </div>
        </a>
    );
}
