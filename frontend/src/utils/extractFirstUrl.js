const URL_REGEX = /https?:\/\/[^\s<>"'`]+/gi;

function isValidHttpUrl(candidate) {
    try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
        return parsed.toString();
    } catch {
        return null;
    }
}

/**
 * Strips inline code spans and HTML tags to find all valid http/https URLs in order.
 * Returns { urls, previewUrl, displayText }.
 * Trims the trailing URL from displayText ONLY when urls.length === 1 and it sits at the end.
 */
export function extractUrlsAndTrim(rawText) {
    if (!rawText || typeof rawText !== 'string') {
        return { urls: [], previewUrl: null, displayText: rawText || '' };
    }

    // Mask inline code spans (`...` and <code>...</code>) so URLs inside code are ignored
    const masked = rawText
        .replace(/<code>[\s\S]*?<\/code>/gi, (m) => ' '.repeat(m.length))
        .replace(/`[^`]+`/g, (m) => ' '.repeat(m.length));

    const plain = masked.replace(/<[^>]+>/g, ' ');
    const urls = [];
    const matches = [];
    let match;
    const regex = new RegExp(URL_REGEX.source, 'gi');

    while ((match = regex.exec(plain)) !== null) {
        const cleaned = match[0].replace(/[.,;:!?)'"\]]+$/, '');
        const valid = isValidHttpUrl(cleaned);
        if (valid) {
            urls.push(valid);
            matches.push({ raw: cleaned, index: match.index, end: match.index + match[0].length });
        }
    }

    const previewUrl = urls[0] ?? null;
    let displayText = rawText;

    if (urls.length === 1 && matches.length === 1) {
        const only = matches[0];
        const afterPlain = plain.slice(only.end).trim();
        if (afterPlain === '') {
            // Trim the trailing raw URL (and any empty trailing HTML wrapper like <p></p>)
            const escaped = only.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const mdLinkPattern = new RegExp(`\\[${escaped}\\]\\(${escaped}\\)\\s*$`, 'i');
            const rawTailPattern = new RegExp(`${escaped}[.,;:!?)'"\\]]*\\s*(?:</(?:p|div)>\\s*)*$`, 'i');
            if (mdLinkPattern.test(displayText)) {
                displayText = displayText.replace(mdLinkPattern, '').trim();
            } else {
                displayText = displayText.replace(rawTailPattern, '').replace(/<(p|div)>\s*<\/\1>\s*$/i, '').trim();
            }
        }
    }

    return { urls, previewUrl, displayText };
}

/**
 * Extracts and validates the first http/https URL from plain text or HTML content.
 * Returns null if no valid URL is present.
 */
export function extractFirstUrl(rawText) {
    return extractUrlsAndTrim(rawText).previewUrl;
}
