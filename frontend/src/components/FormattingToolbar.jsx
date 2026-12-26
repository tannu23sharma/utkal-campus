import {
    GalleryLinearIcon,
    ListOrderedLinearIcon,
    ListUnorderedLinearIcon,
} from '@solar-icons/react';

export default function FormattingToolbar({
    editor,
    onMediaClick,
    mediaLabel = 'Add Image',
    charCount = 0,
    maxChars = null,
    onAddThread = null,
    canAddThread = false,
}) {
    const toolBtn = (active) =>
        `w-9 h-9 shrink-0 flex items-center justify-center rounded-full transition-colors text-[13px] ${
            active
                ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/80 dark:text-indigo-400'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/80'
        }`;

    return (
        <div className="shrink-0 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200/80 dark:border-slate-800/80 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] px-4">
            <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
                <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleBold().run()}
                        title="Bold"
                        aria-label="Bold"
                        aria-pressed={Boolean(editor?.isActive('bold'))}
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
                        aria-pressed={Boolean(editor?.isActive('italic'))}
                        className={`${toolBtn(editor?.isActive('italic'))} italic font-serif`}
                    >
                        I
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleUnderline().run()}
                        title="Underline"
                        aria-label="Underline"
                        aria-pressed={Boolean(editor?.isActive('underline'))}
                        className={`${toolBtn(editor?.isActive('underline'))} underline underline-offset-2 font-medium`}
                    >
                        U
                    </button>

                    <span className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-1.5 shrink-0" aria-hidden="true" />

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleBulletList().run()}
                        title="Bullet List"
                        aria-label="Bullet List"
                        aria-pressed={Boolean(editor?.isActive('bulletList'))}
                        className={toolBtn(editor?.isActive('bulletList'))}
                    >
                        <ListUnorderedLinearIcon className="w-[18px] h-[18px]" />
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                        title="Numbered List"
                        aria-label="Numbered List"
                        aria-pressed={Boolean(editor?.isActive('orderedList'))}
                        className={toolBtn(editor?.isActive('orderedList'))}
                    >
                        <ListOrderedLinearIcon className="w-[18px] h-[18px]" />
                    </button>

                    <span className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-1.5 shrink-0" aria-hidden="true" />

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={onMediaClick}
                        title={mediaLabel}
                        aria-label={mediaLabel}
                        className={toolBtn(false)}
                    >
                        <GalleryLinearIcon className="w-[18px] h-[18px]" />
                    </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {onAddThread && (
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={onAddThread}
                            disabled={!canAddThread}
                            className="px-2.5 py-1 rounded-full text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 disabled:opacity-40 transition"
                        >
                            + Add to thread
                        </button>
                    )}

                    {maxChars ? (() => {
                        const remaining = maxChars - charCount;
                        const pct = Math.min(1, charCount / maxChars);
                        const isOver = remaining < 0;
                        const isNear = !isOver && pct >= 0.85;
                        const radius = 9;
                        const circumference = 2 * Math.PI * radius;
                        const strokeDashoffset = circumference * (1 - pct);
                        const ringColor = isOver
                            ? 'text-amber-600 dark:text-amber-400'
                            : isNear
                              ? 'text-amber-500'
                              : 'text-indigo-500 dark:text-indigo-400';

                        return (
                            <div className="flex items-center gap-1.5 pr-1">
                                {(isNear || isOver) && (
                                    <span
                                        className="text-[11px] tabular-nums font-semibold text-amber-600 dark:text-amber-400"
                                    >
                                        {remaining}
                                    </span>
                                )}
                                <svg
                                    viewBox="0 0 24 24"
                                    className="w-5 h-5 -rotate-90"
                                    aria-label={`${charCount} of ${maxChars} characters`}
                                >
                                    <circle
                                        cx="12"
                                        cy="12"
                                        r={radius}
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.2"
                                        className="text-slate-200 dark:text-slate-800"
                                    />
                                    <circle
                                        cx="12"
                                        cy="12"
                                        r={radius}
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.2"
                                        strokeDasharray={circumference}
                                        strokeDashoffset={strokeDashoffset}
                                        strokeLinecap="round"
                                        className={`${ringColor} transition-all duration-150`}
                                    />
                                </svg>
                            </div>
                        );
                    })() : (
                        charCount > 0 && (
                            <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500 shrink-0 pr-1">
                                {charCount}
                            </span>
                        )
                    )}
                </div>
            </div>
        </div>
    );
}
