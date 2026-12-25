import React from 'react';

function renderInline(text) {
    const tokens = [];
    const regex = /(`[^`]+`|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*)/g;
    let lastIndex = 0;
    let match;
    let key = 0;

    while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
            tokens.push(text.slice(lastIndex, match.index));
        }
        const token = match[0];
        if (token.startsWith('`') && token.endsWith('`')) {
            tokens.push(
                <code
                    key={key++}
                    className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono text-[0.85em]"
                >
                    {token.slice(1, -1)}
                </code>
            );
        } else if (token.startsWith('**') && token.endsWith('**')) {
            tokens.push(<strong key={key++}>{renderInline(token.slice(2, -2))}</strong>);
        } else if (token.startsWith('~~') && token.endsWith('~~')) {
            tokens.push(<del key={key++}>{renderInline(token.slice(2, -2))}</del>);
        } else if (token.startsWith('*') && token.endsWith('*')) {
            tokens.push(<em key={key++}>{renderInline(token.slice(1, -1))}</em>);
        }
        lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
        tokens.push(text.slice(lastIndex));
    }
    return tokens;
}

export function renderSafeMarkdown(markdown) {
    if (!markdown) return null;
    const lines = markdown.split('\n');
    const elements = [];
    let i = 0;
    let key = 0;

    while (i < lines.length) {
        const line = lines[i];

        if (line.trim().startsWith('```')) {
            const codeLines = [];
            i++;
            while (i < lines.length && !lines[i].trim().startsWith('```')) {
                codeLines.push(lines[i]);
                i++;
            }
            i++;
            elements.push(
                <pre
                    key={key++}
                    className="my-1.5 p-2.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto text-xs font-mono"
                >
                    <code>{codeLines.join('\n')}</code>
                </pre>
            );
            continue;
        }
        if (line.startsWith('## ')) {
            elements.push(<h2 key={key++} className="text-sm font-bold mt-1">{renderInline(line.slice(3))}</h2>);
            i++;
            continue;
        }
        if (line.startsWith('# ')) {
            elements.push(
                <h1 key={key++} className="text-base font-bold mt-1 mb-0.5">
                    {renderInline(line.slice(2))}
                </h1>
            );
            i++;
            continue;
        }

        if (line.startsWith('- ')) {
            const items = [];
            while (i < lines.length && lines[i].startsWith('- ')) {
                items.push(<li key={i}>{renderInline(lines[i].slice(2))}</li>);
                i++;
            }
            elements.push(
                <ul key={key++} className="list-disc pl-5 my-1 space-y-0.5">
                    {items}
                </ul>
            );
            continue;
        }

        if (/^\d+\.\s/.test(line)) {
            const items = [];
            while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
                items.push(
                    <li key={i}>{renderInline(lines[i].replace(/^\d+\.\s/, ''))}</li>
                );
                i++;
            }
            elements.push(
                <ol key={key++} className="list-decimal pl-5 my-1 space-y-0.5">
                    {items}
                </ol>
            );
            continue;
        }

        if (line.trim() === '') {
            elements.push(<div key={key++} className="h-2" />);
        } else {
            elements.push(
                <p key={key++} className="leading-relaxed">
                    {renderInline(line)}
                </p>
            );
        }
        i++;
    }

    return <div className="space-y-0.5 break-words">{elements}</div>;
}
