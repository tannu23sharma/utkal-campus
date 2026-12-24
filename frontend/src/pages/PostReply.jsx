import { useSmartBack } from '../utils/useSmartBack';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { CloseCircleLinearIcon, GalleryLinearIcon } from '@solar-icons/react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import api from '../api/axios';
import { formatRelativeTime } from '../utils/formatTime';

const ALLOWED_MIME = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/webm',
];

function serializeInline(nodes = []) {
    return nodes
        .map((node) => {
            if (node.type === 'hardBreak') return '\n';
            if (node.type !== 'text') return '';
            let text = node.text || '';
            const marks = node.marks || [];
            for (const mark of marks) {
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
            if (node.type === 'heading' && node.attrs?.level === 1) {
                return `# ${serializeInline(node.content)}`;
            }
            if (node.type === 'paragraph') {
                return serializeInline(node.content);
            }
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

export default function PostReply() {
    const { postId } = useParams();
    const navigate = useNavigate();
    const goBack = useSmartBack(postId ? `/posts/${postId}` : '/#posts');
    const location = useLocation();
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    const fileInputRef = useRef(null);

    const [post, setPost] = useState(location.state?.post || null);
    const [hasText, setHasText] = useState(false);
    const [attachments, setAttachments] = useState([]);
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
                placeholder: 'Write your reply...',
            }),
        ],
        autofocus: true,
        editorProps: {
            attributes: {
                class: 'tiptap w-full bg-transparent border-0 p-0 pt-1 text-base leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none min-h-[96px]',
            },
            handleKeyDown: (_view, event) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    handleSubmitRef.current?.();
                    return true;
                }
                return false;
            },
        },
        onUpdate: ({ editor: ed }) => {
            setHasText(Boolean(ed.getText().trim()));
        },
    });

    const handleSubmitRef = useRef(null);

    useEffect(() => {
        const vv = window.visualViewport;
        if (!vv) return;
        const update = () => {
            setViewport({ height: vv.height, offsetTop: vv.offsetTop });
        };
        vv.addEventListener('resize', update);
        vv.addEventListener('scroll', update);
        return () => {
            vv.removeEventListener('resize', update);
            vv.removeEventListener('scroll', update);
        };
    }, []);

    useEffect(() => {
        if (post) return;
        api.get('/posts')
            .then(({ data }) => {
                const list = Array.isArray(data) ? data : data?.content || [];
                const found = list.find((p) => String(p.id) === String(postId));
                if (found) setPost(found);
            })
            .catch(() => {});
    }, [post, postId]);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') goBack();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [navigate]);

    const handleFileSelect = (e) => {
        setError('');
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;

        const valid = [];
        for (const file of files) {
            if (!ALLOWED_MIME.includes(file.type)) {
                setError(`Unsupported file type: ${file.name}`);
                return;
            }
            const isVideo = file.type.startsWith('video/');
            const maxBytes = isVideo ? 25 * 1024 * 1024 : 10 * 1024 * 1024;
            if (file.size > maxBytes) {
                setError(
                    `${file.name} exceeds the ${isVideo ? '25MB' : '10MB'} limit.`
                );
                return;
            }
            valid.push({
                id: `${Date.now()}-${Math.random()}`,
                file,
                type: isVideo ? 'video' : 'image',
                previewUrl: URL.createObjectURL(file),
            });
        }
        setAttachments((prev) => [...prev, ...valid]);
    };

    const removeAttachment = (id) => {
        setAttachments((prev) => {
            const target = prev.find((a) => a.id === id);
            if (target) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((a) => a.id !== id);
        });
    };

    const canSubmit = (hasText || attachments.length > 0) && !submitting;

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        if (!canSubmit || !editor) return;
        setSubmitting(true);
        setError('');
        try {
            let uploadedMedia = [];
            if (attachments.length > 0) {
                const formData = new FormData();
                attachments.forEach((a) => formData.append('files', a.file));
                const { data } = await api.post(
                    `/posts/${postId}/comments/media`,
                    formData,
                    { headers: { 'Content-Type': 'multipart/form-data' } }
                );
                uploadedMedia = data;
            }

            const markdown = tiptapToMarkdown(editor.getJSON());
            await api.post(`/posts/${postId}/comments`, {
                content: markdown,
                media: uploadedMedia,
            });

            navigate(`/posts/${postId}`, {
                replace: true,
                state: {
                    post: post
                        ? { ...post, commentCount: (post.commentCount || 0) + 1 }
                        : null,
                },
            });
        } catch (err) {
            setError(
                err.response?.data?.error ||
                    err.response?.data?.message ||
                    'Failed to post reply. Please try again.'
            );
            setSubmitting(false);
        }
    };

    handleSubmitRef.current = handleSubmit;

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
            className="overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors"
        >
            <header className="shrink-0 z-10 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur">
                <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={goBack}
                        aria-label="Close"
                        className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        <CloseCircleLinearIcon className="w-5 h-5" />
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={!canSubmit}
                        className="px-4 py-1.5 rounded-full text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-default transition"
                    >
                        {submitting ? 'Sending...' : 'Reply'}
                    </button>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto max-w-2xl w-full mx-auto px-4 py-4 flex flex-col">
                {error && (
                    <div className="mb-4 p-3 text-xs bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 rounded-lg border border-red-200 dark:border-red-900">
                        {error}
                    </div>
                )}

                {/* Parent Post + Vertical Thread Line */}
                {post && (
                    <div className="flex gap-3">
                        <div className="flex flex-col items-center">
                            <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-sm font-semibold shrink-0">
                                {(post.authorName || 'U').charAt(0).toUpperCase()}
                            </div>
                            <div className="w-0.5 flex-1 my-1.5 bg-slate-200 dark:bg-slate-800 min-h-6" />
                        </div>
                        <div className="pb-4 flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold truncate">
                                    {post.authorName}
                                </span>
                                <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">
                                    {post.createdAt ? formatRelativeTime(post.createdAt) : ''}
                                </span>
                            </div>
                            {post.title && (
                                <p className="text-sm font-medium mt-0.5">{post.title}</p>
                            )}
                            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-wrap">
                                {post.content}
                            </p>
                        </div>
                    </div>
                )}

                {/* Open, Borderless Live Rich Text Editor */}
                <div className="flex-1 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center text-sm font-semibold shrink-0 mt-0.5">
                        {(currentUser?.fullName || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                        <EditorContent editor={editor} />

                        {/* Inline Media Previews */}
                        {attachments.length > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {attachments.map((item) => (
                                    <div
                                        key={item.id}
                                        className="relative rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 aspect-video"
                                    >
                                        {item.type === 'video' ? (
                                            <video
                                                src={item.previewUrl}
                                                preload="metadata"
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <img
                                                src={item.previewUrl}
                                                alt="Attachment preview"
                                                className="w-full h-full object-cover"
                                            />
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => removeAttachment(item.id)}
                                            aria-label="Remove attachment"
                                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center text-xs hover:bg-slate-900"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {/* Minimal 9-Item Formatting & Media Toolbar */}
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
                        title="Add Image or Video"
                        aria-label="Add Image or Video"
                        className={toolBtn(false)}
                    >
                        <GalleryLinearIcon className="w-4 h-4" />
                    </button>
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                        onChange={handleFileSelect}
                        className="hidden"
                    />
                </div>
            </div>
        </div>
    );
}
