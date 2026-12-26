export const ANNOUNCEMENT_TAGS = [
    { id: 'GENERAL', label: 'General' },
    { id: 'EXAM', label: 'Exam' },
    { id: 'ACADEMIC', label: 'Academic' },
    { id: 'EVENT', label: 'Event' },
    { id: 'HOLIDAY', label: 'Holiday' },
    { id: 'NOTICE', label: 'Notice' },
    { id: 'URGENT', label: 'Urgent' },
];

const TAG_LABELS = Object.fromEntries(ANNOUNCEMENT_TAGS.map((t) => [t.id, t.label]));

/**
 * Derive consistent announcement display metadata from a PostResponse object
 * for both the /#announcements listing cards and the AnnouncementDetail view.
 */
export function classifyNotice(post) {
    if (!post) {
        return {
            tag: 'GENERAL',
            category: 'General',
            isPinned: false,
            scope: 'University-wide',
            issuedBy: null,
            issuedAt: null,
            postedBy: null,
        };
    }

    const rawTag = String(post.announcementTag || 'GENERAL').toUpperCase();
    const tag = TAG_LABELS[rawTag] ? rawTag : 'GENERAL';
    const category = TAG_LABELS[tag];

    const isPinned = Boolean(post.isPinned) || tag === 'URGENT';

    const scope =
        post.visibility === 'DEPARTMENT' && post.department
            ? post.department
            : 'University-wide';

    const issuedBy = post.issuedBy?.trim() || null;
    const issuedAt = post.issuedAt || post.createdAt;
    const postedBy = post.authorUsername
        ? `@${post.authorUsername}`
        : post.authorName || null;

    return { tag, category, isPinned, scope, issuedBy, issuedAt, postedBy };
}
