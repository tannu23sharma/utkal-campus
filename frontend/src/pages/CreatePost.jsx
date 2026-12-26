import { useSmartBack } from '../utils/useSmartBack';
import { AltArrowDownLinearIcon, CloseCircleLinearIcon, GalleryLinearIcon } from '@solar-icons/react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import api from '../api/axios';
import { FloatingInput } from '../components/FloatingField';
import UrlPreviewCard from '../components/UrlPreviewCard';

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
                else if (mark.type === 'strike') text = `~~${text}~~`;
            }
            return text;
        })
        .join('');
}

function tiptapToMarkdown(doc) {
    if (!doc?.content) return '';
    return doc.content
        .map((node) => {
            if (node.type === 'paragraph') return serializeInline(node.content);
            if (node.type === 'codeBlock') {
                const code = (node.content || []).map((n) => n.text || '').join('');
                return `\`\`\`\n${code}\n\`\`\``;
            }
            if (node.type === 'bulletList') {
                return (node.content || [])
                    .map((li) => `- ${serializeInline(li.content?.[0]?.content)}`)
                    .join('\n');
            }
            if (node.type === 'orderedList') {
                return (node.content || [])
                    .map((li, idx) => `${idx + 1}. ${serializeInline(li.content?.[0]?.content)}`)
                    .join('\n');
            }
            return '';
        })
        .join('\n')
        .trim();
}

export default function CreatePost({ mode = 'post' }) {
    const isAnnouncement = mode === 'announcement';
    const isLostFound = mode === 'lost-found';
    const navigate = useNavigate();
    const goBack = useSmartBack(
        isAnnouncement ? '/#announcements' : isLostFound ? '/#lost-found' : '/#posts'
    );
    const fileInputRef = useRef(null);
    const [heading, setHeading] = useState('');
    const [issuedBy, setIssuedBy] = useState('');
    const [statusType, setStatusType] = useState('Lost');
    const [locationText, setLocationText] = useState('');
    const [hasText, setHasText] = useState(false);
    const [editorText, setEditorText] = useState('');
    const [imageFile, setImageFile] = useState(null);
    const [visibility, setVisibility] = useState(
        () =>
            JSON.parse(localStorage.getItem('userPrivacy') || '{}')
                .defaultPostVisibility || 'GLOBAL'
    );
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [viewport, setViewport] = useState(() => ({
        height: typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.height : null,
        offsetTop: typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.offsetTop : 0,
    }));

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: false,
                blockquote: false,
                horizontalRule: false,
            }),
            Placeholder.configure({
                placeholder: isLostFound ? 'Describe the item...' : 'Write your post...',
            }),
        ],
        autofocus: true,
        editorProps: {
            attributes: {
                class: 'tiptap w-full bg-transparent border-0 p-0 pt-1 text-base leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none min-h-[180px]',
            },
        },
        onUpdate: ({ editor: ed }) => {
            const txt = ed.getText();
            setHasText(Boolean(txt.trim()));
            setEditorText(txt);
        },
    });

    useEffect(() => {
        const vv = window.visualViewport;
        if (!vv) return;
        const update = () => setViewport({ height: vv.height, offsetTop: vv.offsetTop });
        vv.addEventListener('resize', update);
        vv.addEventListener('scroll', update);
        return () => {
            vv.removeEventListener('resize', update);
            vv.removeEventListener('scroll', update);
        };
    }, []);

    const canSubmit =
        (hasText || Boolean(imageFile)) &&
        (!isLostFound || Boolean(heading.trim())) &&
        !submitting;

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        if (!canSubmit || !editor) return;
        setSubmitting(true);
        setError('');
        try {
            const markdown = tiptapToMarkdown(editor.getJSON());
            const plainFirstLine =
                editor
                    .getText()
                    .split('\n')
                    .map((l) => l.trim())
                    .find(Boolean) || 'Post';
            const derivedTitle =
                plainFirstLine.length > 80
                    ? `${plainFirstLine.slice(0, 77)}...`
                    : plainFirstLine;

            const fullTitle = isAnnouncement
                ? heading.trim()
                : isLostFound
                  ? `[${statusType}] ${heading.trim()}`
                  : derivedTitle;
            const fullContent = isLostFound && locationText.trim()
                ? `${markdown ? `${markdown}\n\n` : ''}Location: ${locationText.trim()}`
                : markdown || ' ';

            const formData = new FormData();
            formData.append('title', fullTitle);
            formData.append('content', fullContent);
            formData.append(
                'category',
                isAnnouncement ? 'ANNOUNCEMENT' : isLostFound ? 'LOST_AND_FOUND' : 'QUESTION'
            );
            formData.append('visibility', visibility);
            if (isAnnouncement && issuedBy.trim()) formData.append('issuedBy', issuedBy.trim());
            if (imageFile) formData.append('image', imageFile);
            await api.post('/posts', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            navigate(
                isAnnouncement ? '/#announcements' : isLostFound ? '/#lost-found' : '/#posts',
                { replace: true }
            );
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to publish post.');
            setSubmitting(false);
        }
    };

    const toolBtn = (active) =>
        `min-w-[40px] h-10 shrink-0 flex items-center justify-center rounded-lg transition text-xs font-semibold ${
            active
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                : 'text-slate-600 hover:text-indigo-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-indigo-400 dark:hover:bg-slate-800/80'
        }`;

    return (
        <div
            style={{
                height: viewport.height ? `${viewport.height}px` : '100dvh',
                transform: viewport.offsetTop ? `translateY(${viewport.offsetTop}px)` : undefined,
            }}
            className="overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        >
            <header className="shrink-0 z-10 flex items-center justify-between px-4 h-14 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur max-w-2xl w-full mx-auto">
                <button
                    type="button"
                    onClick={goBack}
                    aria-label="Back"
                    className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
                >
                    <CloseCircleLinearIcon className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() =>
                            setVisibility((v) => (v === 'GLOBAL' ? 'DEPARTMENT' : 'GLOBAL'))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition"
                    >
                        <span>{visibility === 'DEPARTMENT' ? 'My Department' : 'University'}</span>
                        <AltArrowDownLinearIcon className="w-3 h-3 text-slate-400" />
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={!canSubmit}
                        className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold rounded-full transition"
                    >
                        {submitting ? 'Posting...' : 'Post'}
                    </button>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto max-w-2xl w-full mx-auto px-4 py-4 space-y-4">
                {error && (
                    <div className="p-3 text-xs bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 rounded-lg border border-red-200 dark:border-red-900">
                        {error}
                    </div>
                )}

                {isAnnouncement && (
                    <div className="space-y-3 mb-3">
                        <FloatingInput
                            id="ann-heading"
                            label="Heading"
                            type="text"
                            required
                            value={heading}
                            onChange={(e) => setHeading(e.target.value)}
                        />
                        <FloatingInput
                            id="ann-issued-by"
                            label="Issued by (optional)"
                            type="text"
                            value={issuedBy}
                            onChange={(e) => setIssuedBy(e.target.value)}
                        />
                    </div>
                )}

                {isLostFound && (
                    <div className="space-y-3 mb-3">
                        <div className="flex items-center gap-2">
                            {['Lost', 'Found'].map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setStatusType(s)}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                                        statusType === s
                                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                                            : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                    }`}
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                        <FloatingInput
                            id="lf-item-name"
                            label="Item name"
                            type="text"
                            required
                            value={heading}
                            onChange={(e) => setHeading(e.target.value)}
                        />
                        <FloatingInput
                            id="lf-location"
                            label="Location (optional, e.g. Library 2nd Floor)"
                            type="text"
                            value={locationText}
                            onChange={(e) => setLocationText(e.target.value)}
                        />
                    </div>
                )}
                <EditorContent editor={editor} />
                <UrlPreviewCard text={editorText} debounceMs={600} />

                {imageFile && (
                    <div className="relative inline-block rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 max-w-xs">
                        {imageFile.type === 'application/pdf' ? (
                            <p className="pl-3 pr-10 py-3 text-xs truncate">📄 {imageFile.name}</p>
                        ) : (
                            <img src={URL.createObjectURL(imageFile)} alt="Attachment preview" className="max-h-48 w-auto object-cover" />
                        )}
                        <button
                            type="button"
                            onClick={() => setImageFile(null)}
                            aria-label="Remove image"
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center text-xs hover:bg-slate-900"
                        >
                            ✕
                        </button>
                    </div>
                )}
            </main>

            <div className="shrink-0 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] px-4">
                <div className="max-w-2xl mx-auto flex items-center gap-1 overflow-x-auto no-scrollbar">
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleBold().run()}
                        title="Bold"
                        aria-label="Bold"
                        className={`${toolBtn(editor?.isActive('bold'))} font-bold`}
                    >
                        B
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleItalic().run()}
                        title="Italic"
                        aria-label="Italic"
                        className={`${toolBtn(editor?.isActive('italic'))} italic font-serif`}
                    >
                        I
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleStrike().run()}
                        title="Strikethrough"
                        aria-label="Strikethrough"
                        className={`${toolBtn(editor?.isActive('strike'))} line-through`}
                    >
                        S
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleCode().run()}
                        title="Inline Code"
                        aria-label="Inline Code"
                        className={`${toolBtn(editor?.isActive('code'))} font-mono`}
                    >
                        {'<>'}
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                        title="Code Block"
                        aria-label="Code Block"
                        className={`${toolBtn(editor?.isActive('codeBlock'))} font-mono text-[11px]`}
                    >
                        {'{ }'}
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleBulletList().run()}
                        title="Bullet List"
                        aria-label="Bullet List"
                        className={toolBtn(editor?.isActive('bulletList'))}
                    >
                        •≡
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                        title="Numbered List"
                        aria-label="Numbered List"
                        className={toolBtn(editor?.isActive('orderedList'))}
                    >
                        1.
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => fileInputRef.current?.click()}
                        title="Add Image"
                        aria-label="Add Image"
                        className={toolBtn(false)}
                    >
                        <GalleryLinearIcon className="w-4 h-4" />
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,.gif"
                        onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                        className="hidden"
                    />
                </div>
            </div>
        </div>
    );
}
