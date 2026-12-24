const URL_REGEX = /https?:\/\/[^\s<>"'`]+/i;

/**
 * Extracts and validates the first http/https URL from plain text or HTML content.
 * Returns null if no valid URL is present.
 */
export function extractFirstUrl(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;

    // Strip HTML tags (used by PostCard rich-text content) while preserving whitespace
    const plain = rawText.replace(/<[^>]+>/g, ' ');
    const match = plain.match(URL_REGEX);
    if (!match) return null;

    let candidate = match[0].replace(/[.,;:!?)'"\]]+$/, '');
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
        return parsed.toString();
    } catch {
        return null;
    }
}
