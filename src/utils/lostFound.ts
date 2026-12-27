import {
  CheckCircleLinearIcon,
  DangerCircleLinearIcon,
  EyeLinearIcon,
} from '@solar-icons/react';
import type { PostItem } from '@/types/campus';

export type LostFoundStatusKey = 'LOST' | 'FOUND' | 'RESOLVED';

export const LOST_FOUND_META: Record<
  LostFoundStatusKey,
  {
    label: string;
    surface: string;
    badge: string;
    Icon: typeof DangerCircleLinearIcon;
  }
> = {
  LOST: {
    label: 'Lost',
    surface: 'bg-rose-50/60 dark:bg-rose-950/20',
    badge: 'bg-rose-100/80 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
    Icon: DangerCircleLinearIcon,
  },
  FOUND: {
    label: 'Found',
    surface: 'bg-sky-50/60 dark:bg-sky-950/20',
    badge: 'bg-sky-100/80 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
    Icon: EyeLinearIcon,
  },
  RESOLVED: {
    label: 'Resolved',
    surface: 'bg-emerald-50/60 dark:bg-emerald-950/20',
    badge:
      'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    Icon: CheckCircleLinearIcon,
  },
};

export interface LostFoundDetails {
  statusKey: LostFoundStatusKey;
  itemName: string;
  location: string;
  messageBody: string;
}

export function parseLostFoundDetails(post: PostItem): LostFoundDetails {
  const title = post.title || '';
  const isFoundPrefix = /^\[FOUND\]/i.test(title);
  const statusKey: LostFoundStatusKey =
    post.lostFoundStatus === 'RESOLVED'
      ? 'RESOLVED'
      : post.lostFoundStatus === 'FOUND' || isFoundPrefix
        ? 'FOUND'
        : 'LOST';
  const itemName =
    title.replace(/^\[(LOST|FOUND|RESOLVED)\]\s*/i, '').trim() ||
    'Lost & Found Item';
  const rawContent = post.content || '';
  const locationMatch = rawContent.match(/(?:^|\n)\s*Location:\s*(.+)/i);
  const location = locationMatch ? locationMatch[1].trim() : '';
  const messageBody = rawContent
    .replace(/(?:^|\n)\s*Location:\s*.+/gi, '')
    .trim();
  return { statusKey, itemName, location, messageBody };
}
