'use client';

import type { CSSProperties, MouseEventHandler, ReactNode } from 'react';

export type ContentCardTone = 'default' | 'lost' | 'found' | 'resolved';

const TONE_CLASSES: Record<ContentCardTone, string> = {
  default: 'hover:bg-slate-50/70 dark:hover:bg-slate-900/40',
  lost: 'bg-rose-50/70 dark:bg-rose-950/25 hover:bg-rose-50 dark:hover:bg-rose-950/35',
  found: 'bg-emerald-50/70 dark:bg-emerald-950/25 hover:bg-emerald-50 dark:hover:bg-emerald-950/35',
  resolved: 'bg-slate-50/80 dark:bg-slate-900/40 hover:bg-slate-100/70 dark:hover:bg-slate-900/60',
};

export interface ContentCardMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
  tone?: 'default' | 'danger' | 'success';
  icon?: ReactNode;
}

export interface ContentCardProps {
  avatar: ReactNode;
  headerLeft: ReactNode;
  headerRight?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  tone?: ContentCardTone;
  className?: string;
  style?: CSSProperties;
  onClick?: MouseEventHandler<HTMLElement>;
}

const MENU_ITEM_TONES: Record<NonNullable<ContentCardMenuItem['tone']>, string> = {
  default: 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800',
  danger: 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40',
  success: 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40',
};

export function ContentCardMenu({
  items,
  align = 'right',
}: {
  items: ContentCardMenuItem[];
  align?: 'left' | 'right';
}) {
  if (items.length === 0) return null;

  return (
    <div
      className={`absolute top-0 ${
        align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'
      } w-44 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl shadow-xl shadow-slate-900/10 dark:shadow-black/40 z-20 p-1.5 flex flex-col gap-0.5 menu-pop`}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={item.onSelect}
          className={`w-full flex items-center gap-2.5 text-left px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
            MENU_ITEM_TONES[item.tone || 'default']
          }`}
        >
          {item.icon && <span className="w-4 h-4 shrink-0 flex items-center justify-center">{item.icon}</span>}
          <span className="truncate">{item.label}</span>
        </button>
      ))}
    </div>
  );
}

export default function ContentCard({
  avatar,
  headerLeft,
  headerRight,
  children,
  footer,
  tone = 'default',
  className = '',
  style,
  onClick,
}: ContentCardProps) {
  return (
    <article
      style={style}
      onClick={onClick}
      className={`group flex gap-3 px-4 py-3.5 transition-colors ${TONE_CLASSES[tone]} ${className}`}
    >
      <div className="shrink-0 pt-0.5">{avatar}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">{headerLeft}</div>
          {headerRight && <div className="shrink-0 flex items-center gap-1">{headerRight}</div>}
        </div>
        <div className="mt-1 min-w-0">{children}</div>
        {footer && <div className="mt-2.5">{footer}</div>}
      </div>
    </article>
  );
}
