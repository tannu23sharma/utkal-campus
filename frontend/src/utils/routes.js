export function slugify(value, fallback = 'general') {
    if (!value) return fallback;
    const cleaned = String(value)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return cleaned || fallback;
}

export function profilePath(username, fallbackId) {
    if (username) return `/@${encodeURIComponent(username)}`;
    if (fallbackId) return `/profile/${fallbackId}`;
    return '/';
}

export function resourceFolderPath({ courseSlug, yearSlug, subjectSlug } = {}) {
    if (!courseSlug) return '/resources';
    if (!yearSlug) return `/resources/${encodeURIComponent(courseSlug)}`;
    if (!subjectSlug) return `/resources/${encodeURIComponent(courseSlug)}/${encodeURIComponent(yearSlug)}`;
    return `/resources/${encodeURIComponent(courseSlug)}/${encodeURIComponent(yearSlug)}/${encodeURIComponent(subjectSlug)}`;
}

export function resourcePath(resourceOrId) {
    if (resourceOrId && typeof resourceOrId === 'object') {
        const publicId = resourceOrId.publicId || resourceOrId.id;
        const cSlug = resourceOrId.courseSlug || slugify(resourceOrId.courseShortName || resourceOrId.courseName, 'general');
        const ySlug = resourceOrId.yearSlug || slugify(resourceOrId.academicYear, 'unspecified-year');
        const sSlug = resourceOrId.subjectSlug || slugify(resourceOrId.subjectName, 'general');
        return `/resources/${encodeURIComponent(cSlug)}/${encodeURIComponent(ySlug)}/${encodeURIComponent(sSlug)}/${encodeURIComponent(publicId)}`;
    }
    return `/resources/${encodeURIComponent(resourceOrId)}`;
}

export function postPath(postOrId) {
    if (postOrId && typeof postOrId === 'object') {
        const key = postOrId.publicId || postOrId.id;
        return postOrId.category === 'ANNOUNCEMENT' ? `/announcements/${key}` : `/posts/${key}`;
    }
    return `/posts/${postOrId}`;
}

export function postReplyPath(postId) {
    return `/posts/${postId}/reply`;
}

export function ogPostImagePath(idOrPublicId) {
    return `/api/og/image/post/${encodeURIComponent(idOrPublicId)}.png`;
}

export function ogProfileImagePath(username) {
    return `/api/og/image/profile/${encodeURIComponent(username)}.png`;
}
