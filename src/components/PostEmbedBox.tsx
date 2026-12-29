'use client';

import type { ReactNode } from 'react';
import { DocumentTextLinearIcon, MapPointLinearIcon } from '@solar-icons/react';
import type { PostItem } from '@/types/campus';
import { LOST_FOUND_META, parseLostFoundDetails } from '@/utils/claimDesk';
import { classifyNotice } from '@/utils/classifyNotice';

export interface PostEmbedBoxProps {
  post: PostItem;
  compact?: boolean;
  children?: ReactNode;
}

export default function PostEmbedBox({
  post,
  compact = false,
  children,
}: PostEmbedBoxProps) {
  if (post.category === 'LOST_AND_FOUND') {
    const lfDetails = parseLostFoundDetails(post);
    const lfStyle = LOST_FOUND_META[lfDetails.statusKey];
    return (
      <div className={`mt-2 rounded-2xl bg-slate-100/70 dark:bg-slate-900/60 ${compact ? 'p-3' : 'p-3.5'} space-y-1.5`}>
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${lfStyle.badge}`}
          >
            <lfStyle.Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{lfStyle.label}</span>
          </span>
        </div>
        <h3 className={`${compact ? 'text-[14px]' : 'text-[15px]'} font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words`}>
          {lfDetails.itemName}
        </h3>
        {lfDetails.location && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 min-w-0">
            <MapPointLinearIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{lfDetails.location}</span>
          </div>
        )}
        {children}
      </div>
    );
  }

  if (post.category === 'ANNOUNCEMENT' && post.title) {
    const notice = classifyNotice(post);
    return (
      <div className={`mt-2 rounded-2xl bg-slate-100/70 dark:bg-slate-900/60 ${compact ? 'p-3' : 'p-3.5'} space-y-1.5`}>
        {notice.category && (
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100/80 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 whitespace-nowrap shrink-0">
              <DocumentTextLinearIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{notice.category}</span>
            </span>
          </div>
        )}
        <h3 className={`${compact ? 'text-[14px]' : 'text-[15px]'} font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words`}>
          {post.title}
        </h3>
        {post.issuedBy && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Issued by {post.issuedBy}
          </p>
        )}
        {children}
      </div>
    );
  }

  return null;
}
