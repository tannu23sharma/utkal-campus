import {
  AltArrowLeftLinearIcon,
  BellBoldIcon,
  BellLinearIcon,
  Book2BoldIcon,
  Book2LinearIcon,
  BookmarkBoldIcon,
  BookmarkLinearIcon,
  BoxMinimalisticBoldIcon,
  BoxMinimalisticLinearIcon,
  ChatRoundDotsBoldIcon,
  ChatRoundDotsLinearIcon,
  FolderWithFilesBoldIcon,
  FolderWithFilesLinearIcon,
  HistoryBoldIcon,
  HistoryLinearIcon,
  Home2BoldIcon,
  Home2LinearIcon,
  MagnifierBoldIcon,
  MagnifierLinearIcon,
  SettingsLinearIcon,
  UserLinearIcon,
} from '@solar-icons/react';

export function PostIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M7 9h10M7 13h6" />
    </svg>
  );
}

export function PostActiveIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6 3a4 4 0 0 0-4 4v10a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4V7a4 4 0 0 0-4-4H6Zm1 5a1 1 0 1 0 0 2h10a1 1 0 1 0 0-2H7Zm0 4a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2H7Z"
      />
    </svg>
  );
}

export function NoticeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

export function NoticeActiveIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M8 2a2 2 0 1 0 0 4 1 1 0 0 1 1 1v3.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h5v4.5a1 1 0 1 0 2 0V17h5a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 1 0 0-4H8Z" />
    </svg>
  );
}

export const AppIcons = {
  back: AltArrowLeftLinearIcon,
  home: { linear: Home2LinearIcon, bold: Home2BoldIcon },
  posts: { linear: PostIcon, bold: PostActiveIcon },
  notices: { linear: NoticeIcon, bold: NoticeActiveIcon },
  claimDesk: { linear: BoxMinimalisticLinearIcon, bold: BoxMinimalisticBoldIcon },
  academics: { linear: Book2LinearIcon, bold: Book2BoldIcon },
  comments: { linear: ChatRoundDotsLinearIcon, bold: ChatRoundDotsBoldIcon },
  bookmarks: { linear: BookmarkLinearIcon, bold: BookmarkBoldIcon },
  uploads: { linear: FolderWithFilesLinearIcon, bold: FolderWithFilesBoldIcon },
  activities: { linear: HistoryLinearIcon, bold: HistoryBoldIcon },
  notifications: { linear: BellLinearIcon, bold: BellBoldIcon },
  search: { linear: MagnifierLinearIcon, bold: MagnifierBoldIcon },
  profile: UserLinearIcon,
  settings: SettingsLinearIcon,
} as const;
