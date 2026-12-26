import { useSmartBack } from '../utils/useSmartBack';
import { AltArrowDownLinearIcon, CloseCircleLinearIcon } from '@solar-icons/react';
import type { SyntheticEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from "@/lib/navigation";
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import api from "@/lib/apiClient";
import type { UserProfile } from '@/types/campus';
import { FloatingInput } from '../components/FloatingField';
import UrlPreviewCard from '../components/UrlPreviewCard';
import FormattingToolbar from '../components/FormattingToolbar';
import Avatar from '../components/Avatar';
import { tiptapToMarkdown } from '../utils/tiptapMarkdown';
import { readStorageJson } from '../utils/storage';
import { ANNOUNCEMENT_TAGS } from '../utils/classifyNotice';
import { clearFeedCache } from '../utils/feedCache';
import { CONTENT_LIMITS, collapseBlankLines, countCharsWithNewlines, getMaxCharsForMode, normalizeNewlines } from '../utils/contentLimits';
import { useToast } from '../context/ToastContext';
import { compressForUpload } from '../utils/compressUpload';
import { getApiErrorMessage } from '../utils/errorCatalog';

interface ThreadSegment {
    id: number;
    text: string;
}

interface CreatePostProps {
    mode?: 'post' | 'announcement' | 'lost-found';
}

export default function CreatePost({ mode = 'post' }: CreatePostProps) {
    const isAnnouncement = mode === 'announcement';
    const isLostFound = mode === 'lost-found';
    const currentUser = readStorageJson<Partial<UserProfile>>('user', {});
    const navigate = useNavigate();
    const toast = useToast();
    const goBack = useSmartBack(
        isAnnouncement ? '/announcements' : isLostFound ? '/lost-found' : '/posts'
    );
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [heading, setHeading] = useState('');
    const [issuedBy, setIssuedBy] = useState('');
    const [announcementTag, setAnnouncementTag] = useState('GENERAL');
    const [statusType, setStatusType] = useState('Lost');
    const [locationText, setLocationText] = useState('');
    const [hasText, setHasText] = useState(false);
    const [editorText, setEditorText] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [visibility, setVisibility] = useState(
        () => readStorageJson<{ defaultPostVisibility?: string }>('userPrivacy', {}).defaultPostVisibility || 'GLOBAL'
    );
    const [submitting, setSubmitting] = useState(false);
    const [threadSegments, setThreadSegments] = useState<ThreadSegment[]>([]);
    const segmentRefs = useRef<Record<number, HTMLTextAreaElement>>({});
    const pendingFocusSegIdRef = useRef<number | null>(null);
    const maxChars = getMaxCharsForMode(mode);
    const openingCharCount = countCharsWithNewlines(editorText);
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
                placeholder: isLostFound ? 'Describe the item...' : 'Write your post...',
            }),
        ],
        autofocus: true,
        editorProps: {
            attributes: {
                class: 'tiptap w-full bg-transparent border-0 p-0 pt-1 text-base leading-[1.5] text-slate-900 dark:text-slate-100 focus:outline-none',
            },
        },
        onUpdate: ({ editor: ed }) => {
            const txt = normalizeNewlines(ed.getText({ blockSeparator: '\n' }));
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

    useEffect(() => {
        if (!editor?.view?.dom) return;
        editor.view.dom.style.minHeight = threadSegments.length > 0 ? '1.5rem' : '7rem';
    }, [editor, threadSegments.length]);

    useEffect(() => {
        const targetId = pendingFocusSegIdRef.current;
        if (!targetId) return;
        const el = segmentRefs.current[targetId];
        if (el) {
            pendingFocusSegIdRef.current = null;
            el.focus({ preventScroll: true });
            el.setSelectionRange(0, 0);
            requestAnimationFrame(() => {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        }
    }, [threadSegments]);

    const canUseThreads = !isAnnouncement && !isLostFound;
    const allSegmentsValid = !canUseThreads || threadSegments.every((seg) => {
        const normalized = normalizeNewlines(seg.text);
        return normalized.trim().length > 0 && normalized.length <= maxChars;
    });
    const openingOverLimit = openingCharCount > maxChars;
    const titleOverLimit = heading.trim().length > CONTENT_LIMITS.TITLE;

    const canSubmit =
        (hasText || Boolean(imageFile)) &&
        !openingOverLimit &&
        !titleOverLimit &&
        allSegmentsValid &&
        (!isLostFound || Boolean(heading.trim())) &&
        (!isAnnouncement || Boolean(heading.trim())) &&
        !submitting;

    const addThreadSegment = () => {
        if (!canUseThreads) return;
        if (threadSegments.length + 1 >= CONTENT_LIMITS.MAX_THREAD_SEGMENTS) return;
        const newId = Date.now() + Math.random();
        pendingFocusSegIdRef.current = newId;
        setThreadSegments((prev) => [...prev, { id: newId, text: '' }]);
    };

    const updateThreadSegment = (id: number, text: string) => {
        setThreadSegments((prev) => prev.map((s) => (s.id === id ? { ...s, text } : s)));
    };

    const removeThreadSegment = (id: number) => {
        setThreadSegments((prev) => prev.filter((s) => s.id !== id));
    };

    const handleSubmit = async (e?: SyntheticEvent) => {
        if (e) e.preventDefault();
        if (!canSubmit || !editor) return;
        setSubmitting(true);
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
            const rawContent = isLostFound && locationText.trim()
                ? `${markdown ? `${markdown}\n\n` : ''}Location: ${locationText.trim()}`
                : markdown || ' ';
            const fullContent = collapseBlankLines(rawContent) || ' ';
            const category = isAnnouncement ? 'ANNOUNCEMENT' : isLostFound ? 'LOST_AND_FOUND' : 'QUESTION';

            if (canUseThreads && threadSegments.length > 0) {
                const segments = [
                    { title: fullTitle, content: fullContent },
                    ...threadSegments.map((seg, idx) => {
                        const firstLine = seg.text.split('\n').map((l) => l.trim()).find(Boolean) || `Part ${idx + 2}`;
                        const segTitle = firstLine.length > 80 ? `${firstLine.slice(0, 77)}...` : firstLine;
                        return { title: segTitle, content: collapseBlankLines(seg.text) };
                    }),
                ];
                await api.post('/posts/thread', {
                    category,
                    visibility,
                    issuedBy: isAnnouncement && issuedBy.trim() ? issuedBy.trim() : null,
                    tag: isAnnouncement ? announcementTag : null,
                    segments,
                });
            } else {
                const formData = new FormData();
                formData.append('title', fullTitle);
                formData.append('content', fullContent);
                formData.append('category', category);
                formData.append('visibility', visibility);
                if (isAnnouncement) {
                    formData.append('tag', announcementTag);
                    if (issuedBy.trim()) formData.append('issuedBy', issuedBy.trim());
                }
                if (imageFile) {
                    const preparedImage = await compressForUpload(imageFile);
                    formData.append('image', preparedImage);
                }
                await api.post('/posts', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }
            clearFeedCache();
            toast.success(
                threadSegments.length > 0
                    ? 'Thread published.'
                    : isAnnouncement
                      ? 'Announcement published.'
                      : 'Post published.'
            );
            navigate(
                isAnnouncement ? '/announcements' : isLostFound ? '/lost-found' : '/posts',
                { replace: true }
            );
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, 'Could not publish post.'));
            setSubmitting(false);
        }
    };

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
                {isAnnouncement && (
                    <div className="space-y-3 mb-3">
                        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                            {ANNOUNCEMENT_TAGS.map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setAnnouncementTag(t.id)}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 transition ${
                                        announcementTag === t.id
                                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                                            : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                    }`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                        <FloatingInput
                            id="ann-heading"
                            label="Title"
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
                <div className="flex flex-col">
                    <div className="flex items-stretch gap-3">
                        <div className="flex flex-col items-center shrink-0">
                            <Avatar
                                src={currentUser?.profilePictureUrl}
                                name={currentUser?.fullName}
                                sizeClass="w-9 h-9 text-sm font-semibold"
                            />
                            {threadSegments.length > 0 && (
                                <div className="w-[2px] flex-1 rounded-full bg-neutral-200 dark:bg-neutral-700/80 my-1 min-h-[12px]" />
                            )}
                        </div>
                        <div className={`min-w-0 flex-1 space-y-1.5 ${threadSegments.length > 0 ? 'pb-2' : 'pb-3'}`}>
                            <EditorContent editor={editor} />
                            <UrlPreviewCard text={editorText} debounceMs={600} />

                            {imageFile && (
                                <div className="relative inline-block rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 max-w-xs">
                                    <img
                                        src={URL.createObjectURL(imageFile)}
                                        alt="Attachment preview"
                                        className="max-h-48 w-auto object-cover"
                                    />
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
                        </div>
                    </div>

                    {canUseThreads && threadSegments.map((seg, idx) => {
                        const isLast = idx === threadSegments.length - 1;
                        const segLen = countCharsWithNewlines(seg.text);
                        const segOver = segLen > maxChars;
                        return (
                            <div key={seg.id} className="flex items-stretch gap-3">
                                <div className="flex flex-col items-center shrink-0">
                                    <Avatar
                                        src={currentUser?.profilePictureUrl}
                                        name={currentUser?.fullName}
                                        sizeClass="w-9 h-9 text-sm font-semibold"
                                    />
                                    {!isLast && (
                                        <div className="w-[2px] flex-1 rounded-full bg-neutral-200 dark:bg-neutral-700/80 my-1 min-h-[12px]" />
                                    )}
                                </div>
                                <div className={`min-w-0 flex-1 space-y-1 ${isLast ? 'pb-3' : 'pb-2'}`}>
                                    <div className="flex items-center justify-between min-h-[20px] text-xs text-slate-500 dark:text-slate-400">
                                        <span className="font-medium">
                                            Part {idx + 2} of {threadSegments.length + 1}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            {(segOver || segLen / maxChars >= 0.85) && (
                                                <span
                                                    className={`tabular-nums ${
                                                        segOver
                                                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                                            : 'text-amber-600 dark:text-amber-400'
                                                    }`}
                                                >
                                                    {segLen}/{maxChars}
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => removeThreadSegment(seg.id)}
                                                aria-label={`Remove part ${idx + 2}`}
                                                className="text-slate-400 hover:text-rose-500 transition px-1"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    </div>
                                    <textarea
                                        ref={(el) => {
                                            if (el) segmentRefs.current[seg.id] = el;
                                            else delete segmentRefs.current[seg.id];
                                        }}
                                        value={seg.text}
                                        onChange={(e) => {
                                            updateThreadSegment(seg.id, e.target.value);
                                            e.target.style.height = 'auto';
                                            e.target.style.height = `${e.target.scrollHeight}px`;
                                        }}
                                        placeholder="Add another post to your thread..."
                                        rows={1}
                                        className={`w-full bg-transparent border-0 p-0 text-base leading-[1.5] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none overflow-hidden ${
                                            isLast ? 'min-h-[3rem]' : 'min-h-[1.5rem]'
                                        }`}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            </main>

            <FormattingToolbar
                editor={editor}
                onMediaClick={() => fileInputRef.current?.click()}
                mediaLabel="Add Image"
                charCount={openingCharCount}
                maxChars={maxChars}
                onAddThread={
                    canUseThreads && threadSegments.length + 1 < CONTENT_LIMITS.MAX_THREAD_SEGMENTS
                        ? addThreadSegment
                        : null
                }
                canAddThread={hasText && !openingOverLimit}
            />
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="hidden"
            />
        </div>
    );
}
