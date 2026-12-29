export type ContentSectionKey =
  | 'ALL'
  | 'POSTS'
  | 'ANNOUNCEMENTS'
  | 'RESOURCES'
  | 'LOST_AND_FOUND';

export interface ContentSectionMeta {
  key: ContentSectionKey;
  label: string;
  route: string;
}

export const CONTENT_SECTIONS: Record<ContentSectionKey, ContentSectionMeta> = {
  ALL: { key: 'ALL', label: 'All', route: '/search' },
  POSTS: { key: 'POSTS', label: 'Posts', route: '/posts' },
  ANNOUNCEMENTS: {
    key: 'ANNOUNCEMENTS',
    label: 'Announcements',
    route: '/notices',
  },
  RESOURCES: { key: 'RESOURCES', label: 'Resources', route: '/resources' },
  LOST_AND_FOUND: {
    key: 'LOST_AND_FOUND',
    label: 'Lost & Found',
    route: '/claimdesk',
  },
};

export function getSectionLabel(key: ContentSectionKey): string {
  return CONTENT_SECTIONS[key].label;
}
