export const plainText = (text) =>
    (text || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/```|\*\*|~~|[*`]/g, '')
        .replace(/^\s*(#{1,6}|-)\s+/gm, '');