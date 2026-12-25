import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

const inline = (text) =>
    text
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/~~(.+?)~~/g, '<s>$1</s>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>');

// Loads the saved Markdown into the editor
function toHtml(markdown = '') {
    return markdown
        .split(/(```[\s\S]*?```)/)
        .map((block) => {
            if (block.startsWith('```')) {
                const code = block.slice(3, -3).replace(/^\n|\n$/g, '');
                return `<pre><code>${code.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code></pre>`;
            }
            const lines = block.replace(/^\n|\n$/g, '');
            if (!lines) return '';
            return lines.split('\n').map((line) => {
                if (line.startsWith('- ')) return `<ul><li><p>${inline(line.slice(2))}</p></li></ul>`;
                const num = line.match(/^\d+\.\s(.*)/);
                if (num) return `<ol><li><p>${inline(num[1])}</p></li></ol>`;
                return `<p>${inline(line)}</p>`;
            }).join('');
        })
        .join('')
        .replace(/<\/ul><ul>|<\/ol><ol>/g, '');
}

const textOf = (nodes = []) =>
    nodes.map((n) => {
        if (n.type === 'hardBreak') return '\n';
        let text = n.text || '';
        for (const mark of n.marks || []) {
            const symbol = { code: '`', bold: '**', italic: '*', strike: '~~' }[mark.type];
            if (symbol) text = symbol + text + symbol;
        }
        return text;
    }).join('');

function toMarkdown(doc) {
    return (doc.content || []).map((node) => {
        if (node.type === 'codeBlock') return '```\n' + (node.content?.[0]?.text || '') + '\n```';
        if (node.type === 'bulletList' || node.type === 'orderedList') {
            return (node.content || []).map((li, i) =>
                `${node.type === 'bulletList' ? '-' : `${i + 1}.`} ${textOf(li.content?.[0]?.content)}`
            ).join('\n');
        }
        return textOf(node.content);
    }).join('\n').trim();
}

const BUTTONS = [
    ['B', 'bold', 'toggleBold'],
    ['I', 'italic', 'toggleItalic'],
    ['S', 'strike', 'toggleStrike'],
    ['<>', 'code', 'toggleCode'],
    ['{ }', 'codeBlock', 'toggleCodeBlock'],
    ['•≡', 'bulletList', 'toggleBulletList'],
    ['1.', 'orderedList', 'toggleOrderedList'],
];

export default function PostEditor({ value, onChange }) {
    const editor = useEditor({
        extensions: [StarterKit.configure({ heading: false, blockquote: false, horizontalRule: false })],
        content: toHtml(value),
        shouldRerenderOnTransaction: true,
        editorProps: { attributes: { class: 'tiptap min-h-[110px] px-3 py-2 text-sm focus:outline-none' } },
        onUpdate: ({ editor: ed }) => onChange(toMarkdown(ed.getJSON())),
    });

    return (
        <div className="border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800">
            <div className="flex flex-wrap gap-1 p-1 border-b border-slate-200 dark:border-slate-700">
                {BUTTONS.map(([label, name, command]) => (
                    <button
                        key={name}
                        type="button"
                        aria-label={name}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus()[command]().run()}
                        className={`min-w-[36px] h-8 rounded text-xs font-semibold ${editor?.isActive(name) ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <EditorContent editor={editor} />
        </div>
    );
}