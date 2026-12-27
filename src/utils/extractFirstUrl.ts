const URL_REGEX = /https?:\/\/[^\s<>"'`]+/gi;

function isValidHttpUrl(candidate: string): string | null {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractUrlsAndTrim(rawText: unknown): {
  urls: string[];
  previewUrl: string | null;
  displayText: string;
} {
  if (!rawText || typeof rawText !== 'string') {
    return { urls: [], previewUrl: null, displayText: '' };
  }

  const masked = rawText
    .replace(/<code>[\s\S]*?<\/code>/gi, (m) => ' '.repeat(m.length))
    .replace(/`[^`]+`/g, (m) => ' '.repeat(m.length));

  const plain = masked.replace(/<[^>]+>/g, ' ');
  const urls: string[] = [];
  const matches: { raw: string; index: number; end: number }[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(URL_REGEX.source, 'gi');

  while ((match = regex.exec(plain)) !== null) {
    const cleaned = match[0].replace(/[.,;:!?)'"\]]+$/, '');
    const valid = isValidHttpUrl(cleaned);
    if (valid) {
      urls.push(valid);
      matches.push({
        raw: cleaned,
        index: match.index,
        end: match.index + match[0].length,
      });
    }
  }

  const previewUrl = urls[0] ?? null;
  let displayText = rawText;

  if (urls.length === 1 && matches.length === 1) {
    const only = matches[0];
    const afterPlain = plain.slice(only.end).trim();
    if (afterPlain === '') {
      const escaped = only.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const mdLinkPattern = new RegExp(
        `\\[${escaped}\\]\\(${escaped}\\)\\s*$`,
        'i'
      );
      const rawTailPattern = new RegExp(
        `${escaped}[.,;:!?)'"\\]]*\\s*(?:</(?:p|div)>\\s*)*$`,
        'i'
      );
      if (mdLinkPattern.test(displayText)) {
        displayText = displayText.replace(mdLinkPattern, '').trim();
      } else {
        displayText = displayText
          .replace(rawTailPattern, '')
          .replace(/<(p|div)>\s*<\/\1>\s*$/i, '')
          .trim();
      }
    }
  }

  return { urls, previewUrl, displayText };
}

export function extractFirstUrl(rawText: unknown): string | null {
  return extractUrlsAndTrim(rawText).previewUrl;
}
