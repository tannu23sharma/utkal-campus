import { useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { extractFirstUrl } from '../utils/extractFirstUrl';

const previewCache = new Map();

export default function UrlPreviewCard({ text, debounceMs = 0, className = '' }) {
    const firstUrl = useMemo(() => extractFirstUrl(text), [text]);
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
                            : null;
                    previewCache.set(firstUrl, valid);
                    setFetched({ url: firstUrl, data: valid });
                })
                .catch(() => {
                    if (cancelled) return;
                    previewCache.set(firstUrl, null);
                    setFetched({ url: firstUrl, data: null });
                });
        }, debounceMs);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [firstUrl, debounceMs]);

    if (!firstUrl) return null;

    const preview = previewCache.has(firstUrl)
        ? previewCache.get(firstUrl)
        : fetched.url === firstUrl
          ? fetched.data
          : null;

    if (!preview) return null;

    const showImage = Boolean(preview.image) && brokenImgUrl !== preview.image;

    return (
        <a
            href={preview.url || firstUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`block mt-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition overflow-hidden ${className}`}
        >
            {showImage && (
                <div className="w-full aspect-video max-h-64 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <img
                        src={preview.image}
                        alt={preview.title || preview.domain || 'Link preview'}
                        onError={() => setBrokenImgUrl(preview.image)}
                        className="w-full h-full object-cover"
                        loading="lazy"
                    />
                </div>
            )}
            <div className="p-3 space-y-1">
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
                {preview.domain && (
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate pt-0.5">
                        {preview.domain}
                    </p>
                )}
            </div>
        </a>
    );
}
