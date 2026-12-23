import { useState } from 'react';
import {
    BookmarkBoldIcon,
    BookmarkLinearIcon,
    ChatRoundDotsLinearIcon,
    HeartBoldIcon,
    HeartLinearIcon,
    ShareLinearIcon,
} from '@solar-icons/react';

/**
 * Shared unboxed action bar (Like, Comment, Bookmark, Share) with isolated hit targets.
 */
export default function ActionBar({
    liked = false,
    likeCount = 0,
    commentCount = 0,
    bookmarked = false,
    bookmarkCount = 0,
    shareTitle = '',
    shareText = '',
    shareUrl = '',
    onToggleLike,
    onComment,
    onToggleBookmark,
}) {
    const [copied, setCopied] = useState(false);

    const handleShare = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const url = shareUrl || window.location.href;
        if (navigator.share) {
            try {
                await navigator.share({ title: shareTitle, text: shareText, url });
            } catch {
                // User cancelled share
            }
        } else if (navigator.clipboard) {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div
            onClick={(e) => e.stopPropagation()}
            className="pt-1 flex items-center justify-between max-w-sm text-xs text-slate-500 dark:text-slate-400"
        >
            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleLike?.();
                }}
                aria-label="Like"
                className={`min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 transition ${
                    liked
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
                }`}
            >
                {liked ? <HeartBoldIcon className="w-4 h-4" /> : <HeartLinearIcon className="w-4 h-4" />}
                <span>{likeCount}</span>
            </button>

            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onComment?.();
                }}
                aria-label="Comment"
                className="min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
            >
                <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
                <span>{commentCount}</span>
            </button>

            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleBookmark?.();
                }}
                aria-label="Bookmark"
                className={`min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 transition ${
                    bookmarked
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                }`}
            >
                {bookmarked ? (
                    <BookmarkBoldIcon className="w-4 h-4" />
                ) : (
                    <BookmarkLinearIcon className="w-4 h-4" />
                )}
                <span>{bookmarkCount}</span>
            </button>

            <button
                type="button"
                onClick={handleShare}
                aria-label="Share"
                className="min-h-[40px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
            >
                <ShareLinearIcon className="w-4 h-4" />
                {copied && <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Copied</span>}
            </button>
        </div>
    );
}
