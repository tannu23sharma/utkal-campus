'use client';

import type { ReactNode } from 'react';

export interface DropdownMenuProps {
  align?: 'left' | 'right' | 'stretch';
  widthClass?: string;
  className?: string;
  role?: 'menu' | 'listbox';
  children: ReactNode;
}

export default function DropdownMenu({
  align = 'right',
  widthClass = 'w-44',
  className = '',
  role = 'menu',
  children,
}: DropdownMenuProps) {
  const alignClass =
    align === 'stretch'
      ? 'left-0 right-0 origin-top'
      : align === 'left'
        ? 'left-0 origin-top-left'
        : 'right-0 origin-top-right';

  return (
    <div
      role={role}
      className={`absolute top-0 ${alignClass} ${
        align === 'stretch' ? '' : widthClass
      } bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl shadow-xl shadow-slate-900/10 dark:shadow-black/40 z-30 p-1.5 flex flex-col gap-0.5 menu-pop ${className}`}
    >
      {children}
    </div>
  );
}
