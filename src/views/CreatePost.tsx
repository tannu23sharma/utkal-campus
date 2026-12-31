import { useSmartBack } from '../utils/useSmartBack';
import { clearFeedCache } from '../utils/feedCache';
import {
    BoxMinimalisticBoldIcon,
    BoxMinimalisticLinearIcon,
    CloseCircleLinearIcon,
    CropLinearIcon,
    DocumentTextBoldIcon,
    DocumentTextLinearIcon,
} from '@solar-icons/react';
import type { SyntheticEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from "@/lib/navigation";
import { uploadFileDirectly } from '@/lib/directUpload';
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
import { CONTENT_LIMITS, collapseBlankLines, countCharsWithNewlines, getMaxCharsForMode, normalizeNewlines } from '../utils/contentLimits';
import { useToast } from '../context/ToastContext';
import { usePublishQueue } from '../context/PublishQueueContext';
import { compressForUpload } from '../utils/compressUpload';
import { COMPOSER_EMBEDS, type ComposerEmbedType } from '../utils/composerEmbeds';
import { getComposeOrigin } from '../utils/composeMorph';
import { cropFileTo3x4, type CropTransform } from '../utils/cropImageTo3x4';
import PostImageCropModal from '../components/PostImageCropModal';
import CreateResource from './CreateResource';
import { markdownToTiptap } from '../utils/markdownToTiptap';

type CreateMode = 'post' | ComposerEmbedType | 'resource';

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
    originalFile: File;
    previewUrl: string;
    preparedFile: File | null;
    preparing: boolean;
    cropTransform?: CropTransform;
}

const RESOURCE_FORM_ID = 'compose-resource-form';

interface ThreadSegment {
    id: number;
    text: string;
}

interface CreatePostProps {
    mode?: CreateMode;
    editPostId?: number;
}

export default function CreatePost({ mode = 'post', editPostId }: CreatePostProps) {
    const [existingImages, setExistingImages] = useState<{ ref: string; url: string }[]>([]);
    const [originalImageRefs, setOriginalImageRefs] = useState<string[]>([]);
    const isEditing = Boolean(editPostId);
    const [activeMode, setActiveMode] = useState<CreateMode>(mode);
    const isAnnouncement = activeMode === 'announcement';
    const isLostFound = activeMode === 'lost-found';
    const isResource = activeMode === 'resource';
    const currentUser = readStorageJson<Partial<UserProfile>>('user', {});
    const navigate = useNavigate();
    const toast = useToast();
    const { enqueue } = usePublishQueue();
    const goBack = useSmartBack(
        isAnnouncement
            ? '/notices'
            : isLostFound
              ? '/claimdesk'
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
    const [croppingPhotoId, setCroppingPhotoId] = useState<string | null>(null);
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
    const [liveUser, setLiveUser] = useState<Partial<UserProfile>>(() => currentUser);
    useEffect(() => {
        let active = true;
        api.get<Partial<UserProfile>>('/me')
            .then(({ data }) => {
                if (!active || !data) return;
                setLiveUser((prev) => {
                    const merged = { ...prev, ...data };
                    try {
                        localStorage.setItem('user', JSON.stringify(merged));
                    } catch {
                    }
                    return merged;
                });
            })
            .catch(() => {
            });
        return () => {
            active = false;
        };
    }, []);
    const hasCourse = Boolean(
        (liveUser as { courseId?: number | null })?.courseId ||
        liveUser?.course ||
        (liveUser as { departmentId?: number | null })?.departmentId ||
        (liveUser as { department?: string | null })?.department
    );
    const [visibility, setVisibility] = useState<string>(() =>
        (mode === 'announcement' || mode === 'lost-found') && hasCourse
            ? 'DEPARTMENT'
            : 'GLOBAL'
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
        content: isEditing ? undefined : undefined,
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
        if (!isEditing || !editor || !editPostId) return;
        let active = true;
        api.get(`/posts/${editPostId}`).then(({ data }) => {
            if (!active) return;
            setHeading(data.title || '');
            const doc = markdownToTiptap(data.content || '');
            editor.commands.setContent(doc, { emitUpdate: true });
            if (data.announcementTag) setAnnouncementTag(data.announcementTag);
            const refs: string[] = data.imageRefs || [];
            const urls: string[] = data.imageUrls || [];
            setExistingImages(refs.map((ref: string, i: number) => ({ ref, url: urls[i] })));
            setOriginalImageRefs(refs);
        });
        return () => {
            active = false;
        };
    }, [isEditing, editor, editPostId]);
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
        editor.view.dom.style.minHeight =
            threadSegments.length > 0
                ? '1.5rem'
                : isAnnouncement || isLostFound || photos.length > 0
                  ? '3rem'
                  : '7rem';
    }, [editor, threadSegments.length, isAnnouncement, isLostFound, photos.length]);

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
            setPhotos((prev) => [
                ...prev,
                {
                    id,
                    originalFile: file,
                    previewUrl,
                    preparedFile: null,
                    preparing: true,
                },
            ]);
            cropFileTo3x4(file)
                .then((cropped) => {
                    const skipCompress = cropped.size < SKIP_COMPRESS_BYTES;
                    if (skipCompress) return cropped;
                    return compressForUpload(cropped).then((compressed) =>
                        compressed && compressed.size < cropped.size ? compressed : cropped
                    );
                })
                .then((ready) => {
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

    const handleSubmit = (e?: SyntheticEvent) => {
        if (e) e.preventDefault();
        if (!canSubmit || !editor) return;
        setSubmitting(true);

        const markdown = tiptapToMarkdown(editor.getJSON());
        const fullTitle = isAnnouncement
            ? heading.trim()
            : isLostFound
              ? `[${statusType}] ${heading.trim()}`
              : '';
        const rawContent = isLostFound && locationText.trim()
            ? `${markdown ? `${markdown}\n\n` : ''}Location: ${locationText.trim()}`
            : markdown || ' ';
        const fullContent = collapseBlankLines(rawContent) || ' ';
        const category = isAnnouncement ? 'ANNOUNCEMENT' : isLostFound ? 'LOST_AND_FOUND' : 'QUESTION';
        const isThread = canUseThreads && threadSegments.length > 0;
        const threadPayload = isThread
            ? {
                  category,
                  visibility,
                  issuedBy: isAnnouncement && issuedBy.trim() ? issuedBy.trim() : null,
                  tag: isAnnouncement ? announcementTag : null,
                  segments: [
                      { title: fullTitle, content: fullContent },
                      ...threadSegments.map((seg) => ({
                          title: '',
                          content: collapseBlankLines(seg.text),
                      })),
                  ],
              }
            : null;
        const preparedPhotos = photos
            .map((photo) => photo.preparedFile)
            .filter((file): file is File => Boolean(file));
        const tagValue = isAnnouncement ? announcementTag : '';
        const issuedByValue = isAnnouncement ? issuedBy.trim() : '';
        const targetRoute = isAnnouncement
            ? '/notices'
            : isLostFound
              ? '/claimdesk'
              : '/posts';

        enqueue({
            kind: isThread ? 'thread' : isAnnouncement ? 'announcement' : 'post',
            label: isThread
                ? 'Publishing thread...'
                : isAnnouncement
                  ? 'Publishing notice...'
                  : 'Publishing post...',
            successMessage: isThread
                ? 'Thread published.'
                : isAnnouncement
                  ? 'Notice published.'
                  : 'Post published.',
            errorFallback: "Couldn't publish post.",
            onSuccess: () => {
                if (isEditing && editPostId) {
                    window.location.href = `/posts/${editPostId}`;
                } else {
                    navigate(targetRoute, { replace: true });
                }
            },
            run: async (setStatus, setProgress) => {
                if (isEditing && editPostId) {
                    setStatus(preparedPhotos.length > 0 ? 'uploading' : 'publishing');
                    setProgress(2);
                    const newUploadTokens: string[] = [];
                    for (let i = 0; i < preparedPhotos.length; i += 1) {
                        const file = preparedPhotos[i];
                        const uploaded = await uploadFileDirectly({
                            purpose: 'post-image',
                            file,
                            onProgress: (pct) => {
                                const base = (i / preparedPhotos.length) * 70;
                                const slice = (pct / 100) * (70 / preparedPhotos.length);
                                setProgress(Math.round(base + slice));
                            },
                        });
                        newUploadTokens.push(uploaded.uploadToken);
                    }
                    setStatus('publishing');
                    setProgress(80);
                    await api.patch(`/posts/${editPostId}`, {
                        title: fullTitle,
                        content: fullContent,
                        category,
                        announcementTag: isAnnouncement ? announcementTag : undefined,
                        removeImageRefs: originalImageRefs.filter(
                            (ref) => !existingImages.some((img) => img.ref === ref)
                        ),
                        uploadTokens: newUploadTokens,
                    });
                    setProgress(100);
                }
                else if (threadPayload) {
                    setStatus('publishing');
                    setProgress(50);
                    await api.post('/posts/thread', threadPayload);
                    setProgress(100);
                } else {
                    setStatus(preparedPhotos.length > 0 ? 'uploading' : 'publishing');
                    setProgress(2);
                    const uploadTokens: string[] = [];
                    for (let i = 0; i < preparedPhotos.length; i += 1) {
                        const file = preparedPhotos[i];
                        const uploaded = await uploadFileDirectly({
                            purpose: 'post-image',
                            file,
                            onProgress: (pct) => {
                                const base = (i / preparedPhotos.length) * 85;
                                const slice = (pct / 100) * (85 / preparedPhotos.length);
                                setProgress(Math.round(base + slice));
                            },
                        });
                        uploadTokens.push(uploaded.uploadToken);
                    }
                    setStatus('publishing');
                    setProgress(90);
                    await api.post('/posts', {
                        title: fullTitle,
                        content: fullContent,
                        category,
                        visibility,
                        ...(tagValue ? { tag: tagValue } : {}),
                        ...(issuedByValue ? { issuedBy: issuedByValue } : {}),
                        uploadTokens,
                    });
                    setProgress(100);
                }
            },
        });
    };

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
            className={`fixed inset-x-0 overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                closing ? 'compose-morph-out' : 'compose-morph-in'
            }`}
        >
            <header className="shrink-0 z-10 flex items-center justify-between px-4 h-14 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur max-w-2xl w-full mx-auto">
                <div className="flex items-center gap-1 min-w-0">
                    <button
                        type="button"
                        onClick={handleClose}
                        aria-label="Back"
                        className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition shrink-0"
                    >
                        <CloseCircleLinearIcon className="w-5 h-5" />
                    </button>
                    {!isResource && (
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            New post
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {!isResource && (
                        <button
                            type="button"
                            onClick={() => {
                                const next = visibility === 'GLOBAL' ? 'DEPARTMENT' : 'GLOBAL';
                                setVisibility(next);
                                toast.success(
                                    next === 'DEPARTMENT'
                                        ? 'Visible to your department'
                                        : 'Visible to everyone at university',
                                    { id: 'composer-audience', duration: 2200 }
                                );
                            }}
                            title={
                                visibility === 'DEPARTMENT'
                                    ? 'Audience: My Dept (tap to switch to University)'
                                    : 'Audience: University (tap to switch to My Dept)'
                            }
                            aria-label={
                                visibility === 'DEPARTMENT'
                                    ? 'Audience: My Department'
                                    : 'Audience: University'
                            }
                            className="h-8 w-8 shrink-0 flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                        >
                            {visibility === 'DEPARTMENT' ? (
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="w-4 h-4"
                                    aria-hidden="true"
                                >
                                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                                    <circle cx="9" cy="7" r="4" />
                                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                                </svg>
                            ) : (
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="w-4 h-4"
                                    aria-hidden="true"
                                >
                                    <circle cx="12" cy="12" r="10" />
                                    <path d="M2 12h20" />
                                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                                </svg>
                            )}
                        </button>
                    )}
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
                        <span>Add your course in your profile to post to Department.</span>
                        <button
                            type="button"
                            onClick={() => navigate('/profile/edit')}
                            className="font-semibold underline shrink-0"
                        >
                            Edit profile
                        </button>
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

                            {isAnnouncement && (
                                <div className="space-y-3 mt-2 rounded-2xl bg-slate-100/70 dark:bg-slate-900/60 p-3.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                                            {ANNOUNCEMENT_TAGS.filter((t) => t.id === 'GENERAL' || t.id === 'EXAM' || t.id === 'EVENT' || t.id === 'HOLIDAY').map((t) => (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setAnnouncementTag((prev) => (prev === t.id ? 'GENERAL' : t.id))
                                                    }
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
                                        <button
                                            type="button"
                                            aria-label="Remove Notice card"
                                            onClick={() => {
                                                if ((heading.trim() || issuedBy.trim()) && !window.confirm('Remove Notice card and clear its fields?')) {
                                                    return;
                                                }
                                                setActiveMode('post');
                                                setVisibility('GLOBAL');
                                                window.history.replaceState(null, '', '/compose?type=post');
                                            }}
                                            className="w-5 h-5 -mr-0.5 shrink-0 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
                                        >
                                            <CloseCircleLinearIcon className="w-4 h-4" />
                                        </button>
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
                                <div className="space-y-3 mt-2 rounded-2xl bg-slate-100/70 dark:bg-slate-900/60 p-3.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1">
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
                                        <button
                                            type="button"
                                            aria-label="Remove Claim Desk card"
                                            onClick={() => {
                                                if ((heading.trim() || locationText.trim()) && !window.confirm('Remove Claim Desk card and clear its fields?')) {
                                                    return;
                                                }
                                                setActiveMode('post');
                                                setVisibility('GLOBAL');
                                                window.history.replaceState(null, '', '/compose?type=post');
                                            }}
                                            className="w-5 h-5 -mr-0.5 shrink-0 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
                                        >
                                            <CloseCircleLinearIcon className="w-4 h-4" />
                                        </button>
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
                                        label="Location (optional)"
                                        type="text"
                                        value={locationText}
                                        onChange={(e) => setLocationText(e.target.value)}
                                    />
                                </div>
                            )}
                            {existingImages.length > 0 && (
                                <div className="-ml-16 pl-16 pr-4 flex gap-2 overflow-x-auto no-scrollbar py-1">
                                    {existingImages.map((img) => (
                                        <div key={img.ref} className="relative shrink-0 h-52 w-[68%] max-w-[220px] rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                                            <img src={img.url} alt="Existing attachment" className="w-full h-full object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => setExistingImages((prev) => prev.filter((p) => p.ref !== img.ref))}
                                                aria-label="Remove image"
                                                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center text-xs hover:bg-slate-900"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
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
                                                aria-label={`Crop photo ${idx + 1}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setCroppingPhotoId(photo.id);
                                                }}
                                                className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white hover:bg-black/80 flex items-center justify-center select-none transition"
                                            >
                                                <CropLinearIcon className="w-4 h-4" />
                                            </button>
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
                    embedActions={COMPOSER_EMBEDS.map((embed) => {
                        const selected = activeMode === embed.id;
                        const hasEmbedData = Boolean(
                            (activeMode === 'announcement' && (heading.trim() || issuedBy.trim())) ||
                            (activeMode === 'lost-found' && (heading.trim() || locationText.trim()))
                        );
                        const blockedByOther = !selected && activeMode !== 'post' && hasEmbedData;
                        const Icon =
                            embed.id === 'announcement'
                                ? selected
                                    ? DocumentTextBoldIcon
                                    : DocumentTextLinearIcon
                                : selected
                                  ? BoxMinimalisticBoldIcon
                                  : BoxMinimalisticLinearIcon;
                        return (
                            <button
                                key={embed.id}
                                type="button"
                                disabled={blockedByOther}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                    if (blockedByOther) return;
                                    if (selected) {
                                        if (hasEmbedData && !window.confirm(`Remove ${embed.label} card and clear its fields?`)) {
                                            return;
                                        }
                                        setActiveMode('post');
                                        setVisibility('GLOBAL');
                                        window.history.replaceState(null, '', '/compose?type=post');
                                        return;
                                    }
                                    setActiveMode(embed.id);
                                    setThreadSegments([]);
                                    setVisibility(hasCourse ? 'DEPARTMENT' : 'GLOBAL');
                                    window.history.replaceState(null, '', embed.route);
                                }}
                                title={
                                    blockedByOther
                                        ? 'Close or clear the current embed first'
                                        : selected
                                          ? `Remove ${embed.label}`
                                          : `Attach ${embed.label}`
                                }
                                aria-label={selected ? `Remove ${embed.label}` : `Attach ${embed.label}`}
                                aria-pressed={selected}
                                className={`w-9 h-9 shrink-0 flex items-center justify-center rounded-full transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                                    selected
                                        ? 'bg-indigo-600 text-white dark:bg-indigo-500 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/80'
                                }`}
                            >
                                <Icon className="w-[18px] h-[18px]" />
                            </button>
                        );
                    })}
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
            {(() => {
                const targetPhoto = croppingPhotoId
                    ? photos.find((p) => p.id === croppingPhotoId)
                    : null;
                if (!targetPhoto) return null;
                const modalSrc = URL.createObjectURL(targetPhoto.originalFile);
                return (
                    <PostImageCropModal
                        src={modalSrc}
                        initialTransform={targetPhoto.cropTransform}
                        onCancel={() => {
                            URL.revokeObjectURL(modalSrc);
                            setCroppingPhotoId(null);
                        }}
                        onSave={(transform) => {
                            const photoId = targetPhoto.id;
                            const orig = targetPhoto.originalFile;
                            URL.revokeObjectURL(modalSrc);
                            setCroppingPhotoId(null);
                            setPhotos((prev) =>
                                prev.map((p) =>
                                    p.id === photoId
                                        ? { ...p, preparing: true, cropTransform: transform }
                                        : p
                                )
                            );
                            cropFileTo3x4(orig, transform)
                                .then((cropped) => {
                                    const nextPreview = URL.createObjectURL(cropped);
                                    const skipCompress = cropped.size < SKIP_COMPRESS_BYTES;
                                    const compressPromise = skipCompress
                                        ? Promise.resolve(cropped)
                                        : compressForUpload(cropped).then((c) =>
                                              c && c.size < cropped.size ? c : cropped
                                          );
                                    return compressPromise.then((ready) => ({ nextPreview, ready }));
                                })
                                .then(({ nextPreview, ready }) => {
                                    setPhotos((prev) =>
                                        prev.map((p) => {
                                            if (p.id !== photoId) return p;
                                            URL.revokeObjectURL(p.previewUrl);
                                            return {
                                                ...p,
                                                previewUrl: nextPreview,
                                                preparedFile: ready,
                                                preparing: false,
                                                cropTransform: transform,
                                            };
                                        })
                                    );
                                })
                                .catch(() => {
                                    setPhotos((prev) =>
                                        prev.map((p) =>
                                            p.id === photoId ? { ...p, preparing: false } : p
                                        )
                                    );
                                });
                        }}
                    />
                );
            })()}
        </div>
    );
}
