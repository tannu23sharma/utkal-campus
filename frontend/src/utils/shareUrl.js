import { resourcePath } from './routes';

export function getItemSharePath(item, fallbackType = 'posts') {
    if (!item) return '/';
    const id = item.publicId || item.id;
    if (!id) return '/';
    if (
        fallbackType === 'resources' ||
        item.courseShortName !== undefined ||
        item.fileUrl !== undefined
    ) {
        return resourcePath(item);
    }
    if (item.category === 'ANNOUNCEMENT' || fallbackType === 'announcements') {
        return `/announcements/${id}`;
    }
    if (item.category === 'LOST_AND_FOUND' || fallbackType === 'lost-found') {
        return `/lost-found/${id}`;
    }
    return `/posts/${id}`;
}

export function getItemShareUrl(item, fallbackType = 'posts') {
    return `${window.location.origin}${getItemSharePath(item, fallbackType)}`;
}
