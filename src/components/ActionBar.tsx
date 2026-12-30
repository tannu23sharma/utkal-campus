import React from 'react';
import { useToast } from '../context/ToastContext';
import {
  BookmarkBoldIcon,
  BookmarkLinearIcon,
  ChatRoundDotsLinearIcon,
  ShareLinearIcon,
} from '@solar-icons/react';
import HeartBurst from './HeartBurst';
import { waitForPressFeedback } from '../utils/pressFeedback';
import OdometerCount from './OdometerCount';

export interface ActionBarProps {
  liked?: boolean;
  likeCount?: number;
  commentCount?: number;
  bookmarked?: boolean;
  bookmarkCount?: number;
  shareTitle?: string;
  shareText?: string;
  shareUrl?: string;
  onToggleLike?: () => void;
  onComment?: () => void;
  onToggleBookmark?: () => void;
}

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
}: ActionBarProps) {
  const toast = useToast();

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const url = shareUrl || window.location.href;
    if (navigator.share) {
      await waitForPressFeedback();
      try {
        await navigator.share({ title: shareTitle, text: shareText, url });
      } catch {
      }
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied.');
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="pt-0.5 flex items-center justify-between max-w-sm text-xs text-slate-500 dark:text-slate-400"
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onComment?.();
        }}
        aria-label="Comment"
        className="min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-90 transition-[transform,color] duration-150 ease-out"
      >
        <ChatRoundDotsLinearIcon className="w-4 h-4 -scale-x-100" />
        <OdometerCount value={commentCount} />
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleLike?.();
        }}
        aria-label="Like"
        className={`min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 transition ${
          liked
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
        }`}
      >
        <HeartBurst liked={Boolean(liked)} />
        <OdometerCount value={likeCount} />
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggleBookmark?.();
        }}
        aria-label="Bookmark"
        className={`min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 transition ${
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
        <OdometerCount value={bookmarkCount} />
      </button>

      <button
        type="button"
        onClick={handleShare}
        aria-label="Share"
        className="min-h-[32px] px-1.5 font-medium flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-90 transition-[transform,color] duration-150 ease-out"
      >
        <ShareLinearIcon className="w-4 h-4" />
      </button>
    </div>
  );
}
