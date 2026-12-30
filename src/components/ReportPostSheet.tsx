'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AltArrowRightLinearIcon,
  CheckCircleBoldIcon,
} from '@solar-icons/react';
import api from '@/lib/apiClient';
import { getApiErrorMessage } from '../utils/errorCatalog';

const REPORT_REASONS = [
  {
    id: 'spam',
    title: 'Spam or repetitive content',
    description: 'Unwanted promotions, flooding, or duplicate posts',
  },
  {
    id: 'harassment',
    title: 'Harassment or bullying',
    description: 'Abusive language, threats, or targeting a student',
  },
  {
    id: 'explicit',
    title: 'Explicit or inappropriate content',
    description: 'Nudity, vulgar material, or NSFW media',
  },
  {
    id: 'misinformation',
    title: 'Misinformation or fake notice',
    description: 'False announcements, impersonation, or scams',
  },
  {
    id: 'privacy',
    title: 'Privacy violation (PII)',
    description: "Sharing someone's private details without consent",
  },
  {
    id: 'integrity',
    title: 'Academic integrity or copyright',
    description: 'Exam leaks, unauthorized copies, or cheating',
  },
  {
    id: 'off_topic',
    title: 'Wrong section or off-topic',
    description: 'Misplaced notice, Claim Desk, or resource post',
  },
  {
    id: 'other',
    title: 'Something else',
    description: 'Another issue not listed above',
  },
] as const;

interface ReportPostSheetProps {
  isOpen: boolean;
  postId: number;
  onClose: () => void;
}

export default function ReportPostSheet({
  isOpen,
  postId,
  onClose,
}: ReportPostSheetProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyReported, setAlreadyReported] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setSelectedId(null);
      setDetails('');
      setSubmitting(false);
      setError(null);
      setSubmitted(false);
      setAlreadyReported(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const selected = REPORT_REASONS.find((r) => r.id === selectedId) || null;
  const canSubmit =
    Boolean(selected) &&
    !submitting &&
    (selected?.id !== 'other' || details.trim().length > 0);

  const handleSubmit = async () => {
    if (!selected || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await api.post<{
        reported: boolean;
        alreadyReported?: boolean;
      }>(`/posts/${postId}/report`, {
        reasonId: selected.id,
        details: details.trim() || undefined,
      });
      setAlreadyReported(Boolean(data?.alreadyReported));
      setSubmitted(true);
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Could not submit report. Please try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return createPortal(
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Post reported"
      >
        <div
          className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-6 shadow-2xl text-center space-y-4 menu-pop"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <CheckCircleBoldIcon className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold tracking-tight">
              {alreadyReported ? 'Already reported' : 'Post reported'}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {alreadyReported
                ? 'You have already reported this post. Our admins are reviewing it and will take appropriate action if it violates our community guidelines.'
                : 'Thanks for letting us know. Our admins have been notified and will review this post. If it violates our community guidelines, appropriate action will be taken.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[42px] rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 transition select-none"
          >
            Done
          </button>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px]"
      onClick={() => {
        if (!submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Report post"
    >
      <div
        className="w-full sm:max-w-md max-h-[85dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center pt-2.5 pb-2 px-4 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mb-3 sm:hidden" />
          <div className="w-full flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight select-none">
              Report post
            </h2>
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition select-none disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
          <p className="w-full mt-1 text-xs text-slate-500 dark:text-slate-400">
            What type of issue are you reporting?
          </p>
        </div>

        <div className="overflow-y-auto px-2 pb-2 space-y-0.5">
          {REPORT_REASONS.map((reason) => {
            const active = selectedId === reason.id;
            return (
              <button
                key={reason.id}
                type="button"
                disabled={submitting}
                onClick={() => {
                  setSelectedId(reason.id);
                  setError(null);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                  active
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-snug">
                    {reason.title}
                  </div>
                  <div
                    className={`text-xs leading-snug mt-0.5 ${
                      active
                        ? 'text-rose-600/80 dark:text-rose-300/80'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {reason.description}
                  </div>
                </div>
                <AltArrowRightLinearIcon
                  className={`w-4 h-4 shrink-0 ${
                    active
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
              </button>
            );
          })}

          {selectedId === 'other' && (
            <div className="px-2 pt-2 pb-1">
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                maxLength={300}
                placeholder="Briefly describe the issue..."
                className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/40 resize-none"
              />
            </div>
          )}

          {error && (
            <p className="px-3 pt-2 text-xs text-slate-600 dark:text-slate-300">
              {error}
            </p>
          )}
        </div>

        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/60 shrink-0">
          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleSubmit}
            className="w-full min-h-[42px] rounded-full bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed transition select-none"
          >
            {submitting ? 'Submitting...' : 'Submit report'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
