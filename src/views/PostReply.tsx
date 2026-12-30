import { useSmartBack } from '../utils/useSmartBack';
import type { ChangeEvent, SyntheticEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from "@/lib/navigation";
import { CloseCircleLinearIcon } from '@solar-icons/react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import api from "@/lib/apiClient";
import { uploadFileDirectly } from '@/lib/directUpload';
import type { MediaAttachment, PostItem, UserProfile } from '@/types/campus';
import { formatRelativeTime } from '../utils/formatTime';
import { tiptapToMarkdown } from '../utils/tiptapMarkdown';
import { renderSafeMarkdown } from '../utils/renderSafeMarkdown';
import { readStorageJson } from '../utils/storage';
import Avatar from '../components/Avatar';
import FormattingToolbar from '../components/FormattingToolbar';
import { useToast } from '../context/ToastContext';
import { compressForUpload } from '../utils/compressUpload';
import { getApiErrorMessage } from '../utils/errorCatalog';
import { getComposeOrigin } from '../utils/composeMorph';
import { playSound } from '@/lib/sounds';

const ALLOWED_MIME = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/webm',
];

interface PendingAttachment {
    id: string;
    file: File;
    type: 'video' | 'image';
    previewUrl: string;
}

export default function PostReply() {
    const { postId } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const goBack = useSmartBack(postId ? `/posts/${postId}` : '/posts');
    const location = useLocation() as { state?: { post?: PostItem | null } | null };
    const currentUser = readStorageJson<Partial<UserProfile>>('user', {});
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [post, setPost] = useState<PostItem | null>(location.state?.post || null);
    const [hasText, setHasText] = useState(false);
    const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
    const [submitting, setSubmitting] = useState(false);

    const [viewport, setViewport] = useState<{ height: number | null; offsetTop: number }>(() => ({
        height: typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.height : null,
        offsetTop: typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.offsetTop : 0,
    }));

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: false,
                blockquote: false,
                strike: false,
                code: false,
                codeBlock: false,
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

    const handleSubmitRef = useRef<((e?: SyntheticEvent) => Promise<void>) | null>(null);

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
        api.get<PostItem[] | { content?: PostItem[] }>('/posts')
            .then(({ data }) => {
                const list = Array.isArray(data) ? data : data?.content || [];
                const found = list.find((p) => String(p.id) === String(postId));
                if (found) setPost(found);
            })
            .catch(() => {});
    }, [post, postId]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') goBack();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [goBack]);

    const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;

        const valid: PendingAttachment[] = [];
        for (const file of files) {
            if (!ALLOWED_MIME.includes(file.type)) {
                toast.error(`Unsupported file type: ${file.name}`);
                return;
            }
            const isVideo = file.type.startsWith('video/');
            const maxBytes = isVideo ? 25 * 1024 * 1024 : 10 * 1024 * 1024;
            if (file.size > maxBytes) {
                toast.error(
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

    const removeAttachment = (id: string) => {
        setAttachments((prev) => {
            const target = prev.find((a) => a.id === id);
            if (target) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((a) => a.id !== id);
        });
    };

    const canSubmit = (hasText || attachments.length > 0) && !submitting;

    const handleSubmit = async (e?: SyntheticEvent) => {
        if (e) e.preventDefault();
        if (!canSubmit || !editor) return;
        setSubmitting(true);
        try {
            let uploadedMedia: MediaAttachment[] = [];
            if (attachments.length > 0) {
                const preparedFiles = await Promise.all(
                    attachments.map((a) => compressForUpload(a.file))
                );
                const directUploads = await Promise.all(
                    preparedFiles.map((file) =>
                        uploadFileDirectly({
                            purpose: 'comment-media',
                            file,
                            postId,
                        })
                    )
                );
                const { data } = await api.post<MediaAttachment[]>(
                    `/posts/${postId}/comments/media`,
                    {
                        uploads: directUploads.map((u) => ({
                            uploadToken: u.uploadToken,
                        })),
                    }
                );
                uploadedMedia = data;
            }

            const markdown = tiptapToMarkdown(editor.getJSON());
            await api.post(`/posts/${postId}/comments`, {
                content: markdown,
                media: uploadedMedia,
            });

            playSound('action.publish');
            toast.success('Reply posted.');
            navigate(`/posts/${postId}`, {
                replace: true,
                state: {
                    post: post
                        ? { ...post, commentCount: (post.commentCount || 0) + 1 }
                        : null,
                },
            });
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, "Couldn't post reply. Try again."));
            setSubmitting(false);
        }
    };

    handleSubmitRef.current = handleSubmit;

    const [closing, setClosing] = useState(false);
    const composeOrigin = getComposeOrigin();
    const handleClose = () => {
        if (closing) return;
        setClosing(true);
        window.setTimeout(() => {
            goBack();
        }, 420);
    };

    return (
        <div
            style={{
                height: viewport.height ? `${viewport.height}px` : '100dvh',
                top: viewport.offsetTop ? `${viewport.offsetTop}px` : '0px',
                ['--compose-cx' as string]: composeOrigin.cx,
                ['--compose-cy' as string]: composeOrigin.cy,
                ['--compose-r' as string]: composeOrigin.r,
            }}
            className={`fixed inset-x-0 overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors ${
                closing ? 'compose-morph-out' : 'compose-morph-in'
            }`}
        >
            <header className="shrink-0 z-10 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur">
                <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={handleClose}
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
                {post && (
                    <div className="flex gap-3">
                        <div className="flex flex-col items-center">
                            <Avatar
                                src={post.authorAvatarUrl}
                                name={post.authorName}
                                sizeClass="w-9 h-9 text-sm font-semibold"
                            />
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
                            {(post.category === 'ANNOUNCEMENT' || post.category === 'LOST_AND_FOUND') && post.title && (
                                <p className="text-sm font-medium mt-0.5">{post.title}</p>
                            )}
                            {renderSafeMarkdown(
                                post.content,
                                'text-slate-600 dark:text-slate-300 mt-1'
                            )}
                        </div>
                    </div>
                )}

                <div className="flex-1 flex items-start gap-3">
                    <Avatar
                        src={currentUser?.profilePictureUrl}
                        name={currentUser?.fullName}
                        sizeClass="w-9 h-9 text-sm font-semibold mt-0.5"
                    />
                    <div className="flex-1 min-w-0 space-y-3">
                        <EditorContent editor={editor} />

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

            <FormattingToolbar
                editor={editor}
                onMediaClick={() => fileInputRef.current?.click()}
                mediaLabel="Add Image or Video"
                charCount={editor ? editor.getText().trim().length : 0}
            />
            <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                onChange={handleFileSelect}
                className="hidden"
            />
        </div>
    );
}
