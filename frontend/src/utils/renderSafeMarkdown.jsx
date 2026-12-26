import React from 'react';
import { collapseBlankLines } from './contentLimits';

const HTML_TAG_REGEX = /<\/?(?:p|br|div|strong|b|em|i|u|s|del|h[1-3]|ul|ol|li|blockquote|code|a)\b[^>]*>/i;

const INLINE_REGEX =
    /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|<u>[\s\S]*?<\/u>|\*\*\*[\s\S]+?\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*|https?:\/\/[^\s<>"'`]+)/gi;

function isSafeHref(href) {
    if (!href) return false;
    try {
        const u = new URL(href, window.location.origin);
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
        return false;
    }
}

function renderInlineMarkdown(text, keyPrefix = 'in') {
    if (!text) return null;
    const tokens = [];
    const regex = new RegExp(INLINE_REGEX.source, 'gi');
    let lastIndex = 0;
    let match;
    let key = 0;

    while ((match = regex.exec(text)) !== null) {
        if (match[0] === '') {
            regex.lastIndex++;
            continue;
        }
        if (match.index > lastIndex) {
            tokens.push(text.slice(lastIndex, match.index));
        }
        const token = match[0];
        const k = `${keyPrefix}-${key++}`;

        if (token.startsWith('[')) {
            const lm = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/i);
            if (lm && isSafeHref(lm[2])) {
                tokens.push(
                    <a
                        key={k}
                        href={lm[2]}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {lm[1]}
                    </a>
                );
            } else {
                tokens.push(token);
            }
        } else if (/^<u>/i.test(token) && /<\/u>$/i.test(token)) {
            tokens.push(
                <u key={k}>{renderInlineMarkdown(token.slice(3, -4), `${k}-u`)}</u>
            );
        } else if (token.startsWith('***') && token.endsWith('***')) {
            tokens.push(
                <strong key={k}>
                    <em>{renderInlineMarkdown(token.slice(3, -3), `${k}-bi`)}</em>
                </strong>
            );
        } else if (token.startsWith('**') && token.endsWith('**')) {
            tokens.push(
                <strong key={k}>{renderInlineMarkdown(token.slice(2, -2), `${k}-b`)}</strong>
            );
        } else if (token.startsWith('*') && token.endsWith('*')) {
            tokens.push(
                <em key={k}>{renderInlineMarkdown(token.slice(1, -1), `${k}-i`)}</em>
            );
        } else if (/^https?:\/\//i.test(token)) {
            const cleanUrl = token.replace(/[.,;:!?)'"\]]+$/, '');
            const trailing = token.slice(cleanUrl.length);
            if (isSafeHref(cleanUrl)) {
                tokens.push(
                    <React.Fragment key={k}>
                        <a
                            href={cleanUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {cleanUrl}
                        </a>
                        {trailing}
                    </React.Fragment>
                );
            } else {
                tokens.push(token);
            }
        }
        lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
        tokens.push(text.slice(lastIndex));
    }
    return tokens;
}

function renderHtmlNode(node, key) {
    if (node.nodeType === Node.TEXT_NODE) {
        return renderInlineMarkdown(node.textContent || '', `t-${key}`);
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const tag = node.tagName.toLowerCase();
    if (['script', 'style', 'iframe', 'object', 'embed', 'noscript'].includes(tag)) {
        return null;
    }
    const children = Array.from(node.childNodes).map((child, idx) =>
        renderHtmlNode(child, `${key}-${idx}`)
    );

    switch (tag) {
        case 'br':
            return <br key={key} />;
        case 'p':
        case 'div':
            return <p key={key}>{children}</p>;
        case 'strong':
        case 'b':
            return <strong key={key}>{children}</strong>;
        case 'em':
        case 'i':
            return <em key={key}>{children}</em>;
        case 'u':
            return <u key={key}>{children}</u>;
        case 's':
        case 'del':
            return <del key={key}>{children}</del>;
        case 'h1':
            return <h1 key={key}>{children}</h1>;
        case 'h2':
            return <h2 key={key}>{children}</h2>;
        case 'h3':
            return <h3 key={key}>{children}</h3>;
        case 'ul':
            return <ul key={key}>{children}</ul>;
        case 'ol':
            return <ol key={key}>{children}</ol>;
        case 'li':
            return <li key={key}>{children}</li>;
        case 'blockquote':
            return <blockquote key={key}>{children}</blockquote>;
        case 'pre':
            return <p key={key}>{children}</p>;
        case 'code':
            return <code key={key}>{children}</code>;
        case 'a': {
            const href = node.getAttribute('href') || '';
            if (!isSafeHref(href)) return <React.Fragment key={key}>{children}</React.Fragment>;
            return (
                <a
                    key={key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                >
                    {children}
                </a>
            );
        }
        default:
            return <React.Fragment key={key}>{children}</React.Fragment>;
    }
}

function renderSanitizedHtml(html, className) {
    if (typeof DOMParser === 'undefined') {
        return <div className={`utkal-richtext break-words ${className}`}>{html}</div>;
    }
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const nodes = Array.from(doc.body.childNodes).map((n, idx) =>
            renderHtmlNode(n, `html-${idx}`)
        );
        return <div className={`utkal-richtext break-words space-y-3 ${className}`}>{nodes}</div>;
    } catch (err) {
        console.error('[renderSafeMarkdown] Failed to parse HTML:', err);
        return <div className={`utkal-richtext break-words whitespace-pre-wrap ${className}`}>{html}</div>;
    }
}

export function renderSafeMarkdown(content, className = '') {
    if (content == null) return null;
    if (typeof content !== 'string') {
        content = String(content);
    }
    if (!content) return null;

    if (HTML_TAG_REGEX.test(content)) {
        return renderSanitizedHtml(content, className);
    }

    const lines = collapseBlankLines(content).split('\n');
    const elements = [];
    let i = 0;
    let key = 0;

    while (i < lines.length) {
        const line = lines[i];

        if (line.trim().startsWith('```')) {
            i++;
            continue;
        }

        if (line.startsWith('- ')) {
            const items = [];
            while (i < lines.length && lines[i].startsWith('- ')) {
                items.push(<li key={i}>{renderInlineMarkdown(lines[i].slice(2), `ul-${i}`)}</li>);
                i++;
            }
            elements.push(<ul key={key++}>{items}</ul>);
            continue;
        }

        if (/^\d+\.\s/.test(line)) {
            const items = [];
            while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
                items.push(
                    <li key={i}>
                        {renderInlineMarkdown(lines[i].replace(/^\d+\.\s/, ''), `ol-${i}`)}
                    </li>
                );
                i++;
            }
            elements.push(<ol key={key++}>{items}</ol>);
            continue;
        }

        if (line.trim() === '') {
            while (i < lines.length && lines[i].trim() === '') {
                i++;
            }
            continue;
        }

        // Group consecutive non-empty text lines (single \n) into one <p> with <br />
        // while blank lines (\n\n) produce separate <p> elements with space-y-3 gap.
        const paraLines = [];
        while (
            i < lines.length &&
            lines[i].trim() !== '' &&
            !lines[i].trim().startsWith('```') &&
            !lines[i].startsWith('- ') &&
            !/^\d+\.\s/.test(lines[i])
        ) {
            paraLines.push(lines[i]);
            i++;
        }
        elements.push(
            <p key={key++}>
                {paraLines.map((pLine, idx) => (
                    <React.Fragment key={idx}>
                        {idx > 0 && <br />}
                        {renderInlineMarkdown(pLine, `p-${key}-${idx}`)}
                    </React.Fragment>
                ))}
            </p>
        );
    }

    return <div className={`utkal-richtext break-words space-y-3 ${className}`}>{elements}</div>;
}
