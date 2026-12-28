'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useToast } from './ToastContext';
import { clearFeedCache } from '../utils/feedCache';
import { getApiErrorMessage } from '../utils/errorCatalog';

export type QueueJobStatus =
  | 'queued'
  | 'compressing'
  | 'uploading'
  | 'publishing'
  | 'waiting'
  | 'done'
  | 'failed';

export type QueueJobKind = 'post' | 'thread' | 'announcement' | 'resource';

export interface EnqueueJobInput {
  kind: QueueJobKind;
  label: string;
  successMessage: string;
  errorFallback: string;
  run: (
    setStatus: (status: QueueJobStatus) => void,
    setProgress: (percent: number) => void
  ) => Promise<void>;
  onSuccess?: () => void;
}

interface ActiveQueueJob {
  id: string;
  kind: QueueJobKind;
  label: string;
  status: QueueJobStatus;
  progress: number;
}

interface PendingRetryEntry {
  id: string;
  input: EnqueueJobInput;
  attempts: number;
}

interface PublishQueueContextValue {
  jobs: ActiveQueueJob[];
  enqueue: (job: EnqueueJobInput) => string;
}

const PublishQueueContext = createContext<PublishQueueContextValue | null>(null);
const MAX_AUTO_RETRIES = 2;

function isTransientError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const status = (err as { response?: { status?: number } })?.response?.status;
  if (typeof status === 'number') {
    return status >= 500 || status === 408;
  }
  const code = (err as { safeError?: { code?: string } })?.safeError?.code;
  return code === 'NETWORK_OFFLINE';
}

export function PublishQueueProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const toast = useToast();
  const [jobs, setJobs] = useState<ActiveQueueJob[]>([]);
  const [mounted, setMounted] = useState(false);
  const seqRef = useRef(0);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const waitingRef = useRef<PendingRetryEntry[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateJobStatus = useCallback((id: string, status: QueueJobStatus) => {
    setJobs((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
  }, []);

  const updateJobProgress = useCallback((id: string, progress: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));
    setJobs((prev) =>
      prev.map((item) => (item.id === id ? { ...item, progress: clamped } : item))
    );
  }, []);

  const removeJob = useCallback((id: string) => {
    setJobs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleRun = useCallback(
    (id: string, input: EnqueueJobInput, attempts: number) => {
      const execute = async () => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          updateJobStatus(id, 'waiting');
          waitingRef.current.push({ id, input, attempts });
          return;
        }
        try {
          await input.run(
            (nextStatus) => updateJobStatus(id, nextStatus),
            (percent) => updateJobProgress(id, percent)
          );
          updateJobProgress(id, 100);
          updateJobStatus(id, 'done');
          clearFeedCache();
          input.onSuccess?.();
          toast.success(input.successMessage);
          removeJob(id);
        } catch (err: unknown) {
          if (isTransientError(err) && attempts < MAX_AUTO_RETRIES) {
            updateJobStatus(id, 'waiting');
            waitingRef.current.push({ id, input, attempts: attempts + 1 });
            if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
              const delayMs = 1500 * (attempts + 1);
              window.setTimeout(() => {
                const idx = waitingRef.current.findIndex((item) => item.id === id);
                if (idx >= 0) {
                  const [entry] = waitingRef.current.splice(idx, 1);
                  scheduleRun(entry.id, entry.input, entry.attempts);
                }
              }, delayMs);
            }
            return;
          }
          const safeMsg = (err as { safeError?: { message?: string } })
            ?.safeError?.message;
          const message =
            safeMsg || getApiErrorMessage(err, input.errorFallback);
          toast.error(message, {
            action: {
              label: 'Retry',
              onClick: () => {
                setJobs((prev) => [
                  ...prev,
                  {
                    id,
                    kind: input.kind,
                    label: input.label,
                    status: 'queued',
                    progress: 0,
                  },
                ]);
                scheduleRun(id, input, 0);
              },
            },
          });
          removeJob(id);
        }
      };

      chainRef.current = chainRef.current.then(execute, execute);
    },
    [removeJob, toast, updateJobProgress, updateJobStatus]
  );

  useEffect(() => {
    const handleOnline = () => {
      if (waitingRef.current.length === 0) return;
      const pending = waitingRef.current.splice(0, waitingRef.current.length);
      for (const entry of pending) {
        updateJobStatus(entry.id, 'queued');
        scheduleRun(entry.id, entry.input, entry.attempts);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [scheduleRun, updateJobStatus]);

  const enqueue = useCallback(
    (input: EnqueueJobInput): string => {
      seqRef.current += 1;
      const id = `pq-${Date.now()}-${seqRef.current}`;

      setJobs((prev) => [
        ...prev,
        {
          id,
          kind: input.kind,
          label: input.label,
          status: 'queued',
          progress: 0,
        },
      ]);

      scheduleRun(id, input, 0);
      return id;
    },
    [scheduleRun]
  );

  const value = useMemo(() => ({ jobs, enqueue }), [jobs, enqueue]);
  const activeJob = jobs[0];

  return (
    <PublishQueueContext.Provider value={value}>
      {children}
      {mounted &&
        activeJob &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="overflow-hidden fixed bottom-20 sm:bottom-6 right-4 z-[900] w-fit inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/75 dark:bg-slate-100/80 text-slate-50 dark:text-slate-900 text-xs font-medium shadow-sm select-none pointer-events-none"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 rounded-full bg-indigo-500/80 dark:bg-indigo-500/70 transition-[width] duration-300 ease-out"
              style={{ width: `${activeJob.progress}%` }}
            />
            <span className="relative z-10">
              {activeJob.status === 'waiting' ? 'Retrying' : 'Uploading'}
            </span>
            <span className="relative z-10 tabular-nums opacity-90">
              {activeJob.progress}%
            </span>
          </div>,
          document.body
        )}
    </PublishQueueContext.Provider>
  );
}

export function usePublishQueue(): PublishQueueContextValue {
  const ctx = useContext(PublishQueueContext);
  if (!ctx) {
    throw new Error('usePublishQueue must be used within PublishQueueProvider');
  }
  return ctx;
}
