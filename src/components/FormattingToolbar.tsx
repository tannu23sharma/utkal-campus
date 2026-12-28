import { useEffect, useState, type ReactNode } from 'react';
import {
  GalleryLinearIcon,
  ListOrderedLinearIcon,
  ListUnorderedLinearIcon,
} from '@solar-icons/react';
import type { Editor } from '@tiptap/react';

export interface FormattingToolbarProps {
  editor: Editor | null;
  onMediaClick?: () => void;
  mediaLabel?: string;
  charCount?: number;
  maxChars?: number | null;
  onAddThread?: (() => void) | null;
  canAddThread?: boolean;
  embedActions?: ReactNode;
}

export default function FormattingToolbar({
  editor,
  onMediaClick,
  mediaLabel = 'Add Image',
  charCount = 0,
  maxChars = null,
  onAddThread = null,
  canAddThread = false,
  embedActions = null,
}: FormattingToolbarProps) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!editor) return;
    const sync = () => setTick((n) => n + 1);
    editor.on('selectionUpdate', sync);
    editor.on('transaction', sync);
    return () => {
      editor.off('selectionUpdate', sync);
      editor.off('transaction', sync);
    };
  }, [editor]);

  const isActive = (name: string) => Boolean(editor?.isActive(name));

  const toggleListWithMarks = (listType: 'bulletList' | 'orderedList') => {
    if (!editor) return;
    const preserveBold = editor.isActive('bold');
    const preserveItalic = editor.isActive('italic');
    const preserveUnderline = editor.isActive('underline');

    const chain = editor.chain().focus();
    if (listType === 'bulletList') {
      chain.toggleBulletList();
    } else {
      chain.toggleOrderedList();
    }
    if (preserveBold) chain.setBold();
    if (preserveItalic) chain.setItalic();
    if (preserveUnderline) chain.setUnderline();
    chain.run();
  };

  const toolBtn = (active: boolean) =>
    `w-9 h-9 shrink-0 flex items-center justify-center rounded-full transition-colors text-[13px] ${
      active
        ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white shadow-sm'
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
            aria-pressed={isActive('bold')}
            className={`${toolBtn(isActive('bold'))} font-bold`}
          >
            B
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            title="Italic"
            aria-label="Italic"
            aria-pressed={isActive('italic')}
            className={`${toolBtn(isActive('italic'))} italic font-serif`}
          >
            I
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
            title="Underline"
            aria-label="Underline"
            aria-pressed={isActive('underline')}
            className={`${toolBtn(isActive('underline'))} underline underline-offset-2 font-medium`}
          >
            U
          </button>

          <span
            className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-1.5 shrink-0"
            aria-hidden="true"
          />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggleListWithMarks('bulletList')}
            title="Bullet List"
            aria-label="Bullet List"
            aria-pressed={isActive('bulletList')}
            className={toolBtn(isActive('bulletList'))}
          >
            <ListUnorderedLinearIcon className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggleListWithMarks('orderedList')}
            title="Numbered List"
            aria-label="Numbered List"
            aria-pressed={isActive('orderedList')}
            className={toolBtn(isActive('orderedList'))}
          >
            <ListOrderedLinearIcon className="w-[18px] h-[18px]" />
          </button>

          <span
            className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-1.5 shrink-0"
            aria-hidden="true"
          />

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
          {embedActions}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onAddThread && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onAddThread}
              disabled={!canAddThread}
              title="Add to thread"
              aria-label="Add to thread"
              className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-40 transition-colors"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          )}

          {maxChars
            ? (() => {
                const remaining = maxChars - charCount;
                const pct = Math.min(1, charCount / maxChars);
                const isOver = remaining < 0;
                const isNear = !isOver && pct >= 0.85;
                if (!isNear && !isOver) return null;
                const radius = 9;
                const circumference = 2 * Math.PI * radius;
                const strokeDashoffset = circumference * (1 - pct);
                const ringColor = isOver
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-amber-500';

                return (
                  <div className="flex items-center gap-1.5 pr-1">
                    <span className="text-[11px] tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                      {remaining}
                    </span>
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
              })()
            : null}
        </div>
      </div>
    </div>
  );
}
