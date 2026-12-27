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
import CreateResource from './CreateResource';

type CreateMode = 'post' | 'announcement' | 'resource' | 'lost-found';

const CREATE_MODE_OPTIONS: { value: CreateMode; label: string; path: string }[] = [
    { value: 'post', label: 'Post', path: '/compose?type=post' },
    { value: 'announcement', label: 'Announcement', path: '/compose?type=announcement' },
    { value: 'resource', label: 'Resource', path: '/compose?type=resource' },
    { value: 'lost-found', label: 'Lost & Found', path: '/compose?type=lost-found' },
];

const MAX_POST_IMAGES = 6;
const MAX_POST_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
]);
const SKIP_COMPRESS_BYTES = 10 * 1024;

interface SelectedPhoto {
    id: string;
    previewUrl: string;
    preparedFile: File | null;
    preparing: boolean;
}

const RESOURCE_FORM_ID = 'compose-resource-form';

interface ThreadSegment {
    id: number;
    text: string;
}

interface CreatePostProps {
    mode?: CreateMode;
}

export default function CreatePost({ mode = 'post' }: CreatePostProps) {
    const [activeMode, setActiveMode] = useState<CreateMode>(mode);
    const [modeMenuOpen, setModeMenuOpen] = useState(false);
    const modeMenuRef = useRef<HTMLDivElement | null>(null);
    const isAnnouncement = activeMode === 'announcement';
    const isLostFound = activeMode === 'lost-found';
    const isResource = activeMode === 'resource';
    const currentUser = readStorageJson<Partial<UserProfile>>('user', {});
    const navigate = useNavigate();
    const toast = useToast();
    const goBack = useSmartBack(
        isAnnouncement
            ? '/announcements'
            : isLostFound
              ? '/lost-found'
              : isResource
                ? '/resources'
                : '/posts'
    );
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [heading, setHeading] = useState('');
    const [issuedBy, setIssuedBy] = useState('');
    const [announcementTag, setAnnouncementTag] = useState('GENERAL');
    const [statusType, setStatusType] = useState('Lost');
    const [locationText, setLocationText] = useState('');
    const [hasText, setHasText] = useState(false);
    const [editorText, setEditorText] = useState('');
    const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
    const [draggedPhotoIdx, setDraggedPhotoIdx] = useState<number | null>(null);
    const [dragOverPhotoIdx, setDragOverPhotoIdx] = useState<number | null>(null);
    const photosRef = useRef<SelectedPhoto[]>([]);
    photosRef.current = photos;
    useEffect(() => {
        return () => {
            for (const p of photosRef.current) {
                URL.revokeObjectURL(p.previewUrl);
            }
        };
    }, []);
    const [visibility, setVisibility] = useState<string>(
        () => mode === 'announcement' || mode === 'lost-found' ? 'DEPARTMENT' : 'GLOBAL'
    );
    const hasCourse = Boolean(
        (currentUser as { courseId?: number | null })?.courseId || currentUser?.course
    );
    const missingCourseForDept = visibility === 'DEPARTMENT' && !hasCourse;
    const [submitting, setSubmitting] = useState(false);
    const [resourceState, setResourceState] = useState({ canPublish: false, uploading: false });
    const [threadSegments, setThreadSegments] = useState<ThreadSegment[]>([]);
    const segmentRefs = useRef<Record<number, HTMLTextAreaElement>>({});
    const pendingFocusSegIdRef = useRef<number | null>(null);
    const maxChars = getMaxCharsForMode(isResource ? 'post' : activeMode);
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
        if (!modeMenuOpen) return;
        const onPointerDown = (e: PointerEvent) => {
            if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) {
                setModeMenuOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setModeMenuOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [modeMenuOpen]);

    useEffect(() => {
        if (!editor) return;
        const placeholderExt = editor.extensionManager.extensions.find(
            (ext) => ext.name === 'placeholder'
        );
        if (placeholderExt) {
            placeholderExt.options.placeholder = isLostFound
                ? 'Describe the item...'
                : isAnnouncement
                  ? 'Write the announcement...'
                  : 'Write your post...';
            editor.view.dispatch(editor.state.tr);
        }
    }, [editor, isLostFound, isAnnouncement]);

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

    const canUseThreads = activeMode === 'post';
    const allSegmentsValid = !canUseThreads || threadSegments.every((seg) => {
        const normalized = normalizeNewlines(seg.text);
        return normalized.trim().length > 0 && normalized.length <= maxChars;
    });
    const openingOverLimit = openingCharCount > maxChars;
    const titleOverLimit = heading.trim().length > CONTENT_LIMITS.TITLE;

    const preparingPhotos = photos.some((p) => p.preparing);
    const canSubmit =
        (hasText || photos.length > 0) &&
        !preparingPhotos &&
        !openingOverLimit &&
        !titleOverLimit &&
        allSegmentsValid &&
        !missingCourseForDept &&
        (!isLostFound || Boolean(heading.trim())) &&
        (!isAnnouncement || Boolean(heading.trim())) &&
        !submitting;

    const handleSelectPhotos = (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        const incoming = Array.from(fileList);
        const remaining = MAX_POST_IMAGES - photosRef.current.length;
        if (remaining <= 0) {
            toast.error(`You can attach up to ${MAX_POST_IMAGES} photos.`);
            return;
        }
        const batch = incoming.slice(0, remaining);
        if (incoming.length > remaining) {
            toast.error(`Only the first ${remaining} photos were added.`);
        }
        for (const file of batch) {
            if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
                toast.error('Only JPG, PNG, WebP, or GIF photos are supported.');
                continue;
            }
            if (file.size > MAX_POST_IMAGE_BYTES) {
                toast.error('Each photo must be under 10 MB.');
                continue;
            }
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            const previewUrl = URL.createObjectURL(file);
            const skipCompress = file.size < SKIP_COMPRESS_BYTES;
            setPhotos((prev) => [
                ...prev,
                {
                    id,
                    previewUrl,
                    preparedFile: skipCompress ? file : null,
                    preparing: !skipCompress,
                },
            ]);
            if (!skipCompress) {
                compressForUpload(file)
                    .then((compressed) => {
                        const ready =
                            compressed && compressed.size < file.size ? compressed : file;
                        setPhotos((prev) =>
                            prev.map((p) =>
                                p.id === id ? { ...p, preparedFile: ready, preparing: false } : p
                            )
                        );
                    })
                    .catch(() => {
                        setPhotos((prev) =>
                            prev.map((p) =>
                                p.id === id ? { ...p, preparedFile: file, preparing: false } : p
                            )
                        );
                    });
            }
        }
    };

    const removePhoto = (id: string) => {
        setPhotos((prev) => {
            const target = prev.find((p) => p.id === id);
            if (target) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((p) => p.id !== id);
        });
    };

    const reorderPhotos = (fromIdx: number, toIdx: number) => {
        if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
        setPhotos((prev) => {
            if (fromIdx >= prev.length || toIdx >= prev.length) return prev;
            const next = [...prev];
            const [moved] = next.splice(fromIdx, 1);
            next.splice(toIdx, 0, moved);
            return next;
        });
    };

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
                for (const photo of photos) {
                    if (photo.preparedFile) {
                        formData.append('images', photo.preparedFile);
                    }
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
            toast.error(getApiErrorMessage(err, "Couldn't publish post."));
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
                <div className="flex items-center gap-1.5 min-w-0 shrink-0">
                    <div ref={modeMenuRef} className="relative shrink-0">
                        <button
                            type="button"
                            onClick={() => setModeMenuOpen((o) => !o)}
                            className="h-8 inline-flex items-center gap-1 px-2.5 rounded-full text-xs font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition whitespace-nowrap"
                        >
                            <span>
                                {CREATE_MODE_OPTIONS.find((opt) => opt.value === activeMode)?.label || 'Post'}
                            </span>
                            <AltArrowDownLinearIcon className="w-3 h-3 text-slate-500 shrink-0" />
                        </button>
                        {modeMenuOpen && (
                            <div className="absolute right-0 mt-1.5 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-30 py-1 text-xs">
                                {CREATE_MODE_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => {
                                            setActiveMode(opt.value);
                                            setModeMenuOpen(false);
                                            setVisibility(
                                                opt.value === 'announcement' || opt.value === 'lost-found'
                                                    ? 'DEPARTMENT'
                                                    : 'GLOBAL'
                                            );
                                            if (opt.value !== 'post') {
                                                setThreadSegments([]);
                                            }
                                            window.history.replaceState(null, '', opt.path);
                                        }}
                                        className={`w-full text-left px-3.5 py-2 transition ${
                                            activeMode === opt.value
                                                ? 'font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40'
                                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            setVisibility((v) => (v === 'GLOBAL' ? 'DEPARTMENT' : 'GLOBAL'))
                        }
                        className="h-8 shrink-0 inline-flex items-center gap-1 px-2.5 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition whitespace-nowrap"
                    >
                        <span>{visibility === 'DEPARTMENT' ? 'My Dept' : 'University'}</span>
                        <AltArrowDownLinearIcon className="w-3 h-3 text-slate-400 shrink-0" />
                    </button>
                    {isResource ? (
                        <button
                            type="submit"
                            form={RESOURCE_FORM_ID}
                            disabled={!resourceState.canPublish}
                            className="h-8 min-w-[76px] shrink-0 px-3.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold rounded-full transition whitespace-nowrap"
                        >
                            {resourceState.uploading ? 'Publishing...' : 'Publish'}
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={!canSubmit}
                            className="h-8 min-w-[76px] shrink-0 px-3.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold rounded-full transition whitespace-nowrap"
                        >
                            {submitting ? 'Posting...' : 'Post'}
                        </button>
                    )}
                </div>
            </header>

            <main className="flex-1 overflow-y-auto max-w-2xl w-full mx-auto px-4 py-4 space-y-4">
                {isResource ? (
                    <CreateResource
                        embedded
                        formId={RESOURCE_FORM_ID}
                        onStateChange={setResourceState}
                    />
                ) : (
                <>
                {missingCourseForDept && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-2">
                        <span>Add your course to share with classmates.</span>
                        <button
                            type="button"
                            onClick={() => navigate('/profile/edit')}
                            className="font-semibold underline shrink-0"
                        >
                            Add course
                        </button>
                    </div>
                )}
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

                            {photos.length > 0 && (
                                <div
                                    style={{ WebkitOverflowScrolling: 'touch' }}
                                    className="-ml-16 pl-16 scroll-pl-16 -mr-4 pr-4 flex gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth overscroll-x-contain py-1"
                                >
                                    {photos.map((photo, idx) => (
                                        <div
                                            key={photo.id}
                                            draggable
                                            onDragStart={(e) => {
                                                setDraggedPhotoIdx(idx);
                                                e.dataTransfer.effectAllowed = 'move';
                                            }}
                                            onDragOver={(e) => {
                                                e.preventDefault();
                                                e.dataTransfer.dropEffect = 'move';
                                                if (dragOverPhotoIdx !== idx) {
                                                    setDragOverPhotoIdx(idx);
                                                }
                                            }}
                                            onDragLeave={() => {
                                                if (dragOverPhotoIdx === idx) {
                                                    setDragOverPhotoIdx(null);
                                                }
                                            }}
                                            onDrop={(e) => {
                                                e.preventDefault();
                                                if (draggedPhotoIdx !== null) {
                                                    reorderPhotos(draggedPhotoIdx, idx);
                                                }
                                                setDraggedPhotoIdx(null);
                                                setDragOverPhotoIdx(null);
                                            }}
                                            onDragEnd={() => {
                                                setDraggedPhotoIdx(null);
                                                setDragOverPhotoIdx(null);
                                            }}
                                            className={`relative shrink-0 h-52 w-[68%] max-w-[220px] snap-start rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 cursor-grab active:cursor-grabbing transition ${
                                                draggedPhotoIdx === idx ? 'opacity-50 scale-[0.98]' : 'opacity-100'
                                            } ${
                                                dragOverPhotoIdx === idx && draggedPhotoIdx !== idx
                                                    ? 'ring-2 ring-indigo-500'
                                                    : ''
                                            }`}
                                        >
                                            <img
                                                src={photo.previewUrl}
                                                alt={`Photo ${idx + 1}`}
                                                draggable={false}
                                                className={`w-full h-full object-cover select-none transition-opacity ${
                                                    photo.preparing ? 'opacity-60' : 'opacity-100'
                                                }`}
                                            />
                                            {photo.preparing && (
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <span className="w-5 h-5 rounded-full border-2 border-white/80 border-t-transparent animate-spin" />
                                                </div>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => removePhoto(photo.id)}
                                                aria-label={`Remove photo ${idx + 1}`}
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
                </>
                )}
            </main>

            {!isResource && (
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
            )}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={(e) => {
                    handleSelectPhotos(e.target.files);
                    e.target.value = '';
                }}
                className="hidden"
            />
        </div>
    );
}
