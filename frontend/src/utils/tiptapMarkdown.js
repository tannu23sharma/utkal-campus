function serializeInline(nodes = []) {
    return nodes
        .map((node) => {
            if (node.type === 'hardBreak') return '\n';
            if (node.type !== 'text') return '';
            let text = node.text || '';
            for (const mark of node.marks || []) {
                if (mark.type === 'code') text = `\`${text}\``;
                else if (mark.type === 'bold') text = `**${text}**`;
                else if (mark.type === 'italic') text = `*${text}*`;
                else if (mark.type === 'underline') text = `<u>${text}</u>`;
                else if (mark.type === 'strike') text = `~~${text}~~`;
            }
            return text;
        })
        .join('');
}

function serializeListItem(li) {
    return (li.content || [])
        .map((child) => serializeInline(child.content))
        .filter(Boolean)
        .join(' ');
}

export function tiptapToMarkdown(doc) {
    if (!doc?.content) return '';
    return doc.content
        .map((node) => {
            if (node.type === 'heading') {
                const level = Math.min(3, Math.max(1, node.attrs?.level || 1));
                return `${'#'.repeat(level)} ${serializeInline(node.content)}`;
            }
            if (node.type === 'paragraph') {
                return serializeInline(node.content);
            }
            if (node.type === 'blockquote') {
                return (node.content || [])
                    .map((child) => `> ${serializeInline(child.content)}`)
                    .join('\n');
            }
            if (node.type === 'codeBlock') {
                return (node.content || []).map((n) => n.text || '').join('');
            }
            if (node.type === 'bulletList') {
                return (node.content || [])
                    .map((li) => `- ${serializeListItem(li)}`)
                    .join('\n');
            }
            if (node.type === 'orderedList') {
                return (node.content || [])
                    .map((li, idx) => `${idx + 1}. ${serializeListItem(li)}`)
                    .join('\n');
            }
            return '';
        })
        .join('\n')
        .trim();
}
