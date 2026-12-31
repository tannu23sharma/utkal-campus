interface TipTapNode {
    type: string;
    text?: string;
    attrs?: { level?: number };
    marks?: { type: string }[];
    content?: TipTapNode[];
}

function parseInline(text: string): TipTapNode[] {
    const nodes: TipTapNode[] = [];
    let remaining = text;

    const PATTERNS: { re: RegExp; mark?: string }[] = [
        { re: /^\*\*(.+?)\*\*/, mark: 'bold' },
        { re: /^~~(.+?)~~/, mark: 'strike' },
        { re: /^`(.+?)`/, mark: 'code' },
        { re: /^<u>(.+?)<\/u>/, mark: 'underline' },
        { re: /^\*(.+?)\*/, mark: 'italic' },
    ];

    while (remaining.length > 0) {
        let matched = false;
        for (const { re, mark } of PATTERNS) {
            const m = remaining.match(re);
            if (m) {
                nodes.push({
                    type: 'text',
                    text: m[1],
                    marks: mark ? [{ type: mark }] : undefined,
                });
                remaining = remaining.slice(m[0].length);
                matched = true;
                break;
            }
        }
        if (!matched) {
            const nextSpecial = remaining.slice(1).search(/\*\*|~~|`|<u>|\*/);
            const plainLen = nextSpecial === -1 ? remaining.length : nextSpecial + 1;
            const plain = remaining.slice(0, plainLen);
            const last = nodes[nodes.length - 1];
            if (last?.type === 'text' && !last.marks) {
                last.text += plain;
            } else {
                nodes.push({ type: 'text', text: plain });
            }
            remaining = remaining.slice(plainLen);
        }
    }
    return nodes.filter((n) => n.text);
}

export function markdownToTiptap(markdown: string): TipTapNode {
    const content: TipTapNode[] = [];
    const lines = (markdown || '').split('\n');
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];

        if (line.trim() === '') {
            i += 1;
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.*)/);
        if (heading) {
            content.push({
                type: 'heading',
                attrs: { level: heading[1].length },
                content: parseInline(heading[2]),
            });
            i += 1;
            continue;
        }

        if (line.startsWith('> ')) {
            const quoted: TipTapNode[] = [];
            while (i < lines.length && lines[i].startsWith('> ')) {
                quoted.push({ type: 'paragraph', content: parseInline(lines[i].slice(2)) });
                i += 1;
            }
            content.push({ type: 'blockquote', content: quoted });
            continue;
        }

        if (/^-\s+/.test(line)) {
            const items: TipTapNode[] = [];
            while (i < lines.length && /^-\s+/.test(lines[i])) {
                items.push({
                    type: 'listItem',
                    content: [{ type: 'paragraph', content: parseInline(lines[i].replace(/^-\s+/, '')) }],
                });
                i += 1;
            }
            content.push({ type: 'bulletList', content: items });
            continue;
        }

        if (/^\d+\.\s+/.test(line)) {
            const items: TipTapNode[] = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
                items.push({
                    type: 'listItem',
                    content: [{ type: 'paragraph', content: parseInline(lines[i].replace(/^\d+\.\s+/, '')) }],
                });
                i += 1;
            }
            content.push({ type: 'orderedList', content: items });
            continue;
        }

        content.push({ type: 'paragraph', content: parseInline(line) });
        i += 1;
    }

    if (content.length === 0) {
        content.push({ type: 'paragraph', content: [] });
    }

    return { type: 'doc', content };
}