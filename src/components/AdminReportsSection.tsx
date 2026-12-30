'use client';

import { useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import api from '@/lib/apiClient';
import { useNavigate } from '@/lib/navigation';
import { formatRelativeTime } from '@/utils/formatTime';

interface AdminReportItem {
  id: number;
  postId: number;
  postPublicId: string | null;
  postContent: string;
  postCategory: string;
  postRestricted: boolean;
  reporterId: number;
  reporterName: string;
  reporterUsername: string | null;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reviewedAt: string | null;
}

type FilterStatus = 'OPEN' | 'REVIEWED' | 'DISMISSED' | 'ALL';

const FILTERS: { id: FilterStatus; label: string }[] = [
  { id: 'OPEN', label: 'Open' },
  { id: 'REVIEWED', label: 'Reviewed' },
  { id: 'DISMISSED', label: 'Dismissed' },
  { id: 'ALL', label: 'All' },
];

export default function AdminReportsSection() {
  const navigate = useNavigate();
  const toast = useToast();
  const [filter, setFilter] = useState<FilterStatus>('OPEN');
  const [items, setItems] = useState<AdminReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      try {
        const { data } = await api.get<{ reports: AdminReportItem[] }>(
          '/admin/reports',
          filter === 'ALL' ? undefined : { params: { status: filter } }
        );
        if (active) {
          setItems(Array.isArray(data?.reports) ? data.reports : []);
        }
      } catch {
        if (active) {
          toast.error('Could not load reports.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [filter, toast]);

  const updateStatus = async (
    reportId: number,
    nextStatus: 'OPEN' | 'REVIEWED' | 'DISMISSED'
  ) => {
    setBusyId(reportId);
    try {
      await api.patch(`/admin/reports/${reportId}`, { status: nextStatus });
      setItems((prev) =>
        filter === 'ALL'
          ? prev.map((r) =>
              r.id === reportId ? { ...r, status: nextStatus } : r
            )
          : prev.filter((r) => r.id !== reportId)
      );
      toast.success(
        nextStatus === 'REVIEWED'
          ? 'Marked as reviewed.'
          : nextStatus === 'DISMISSED'
            ? 'Report dismissed.'
            : 'Report reopened.'
      );
    } catch {
      toast.error('Could not update report status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition select-none ${
                active
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-2 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          {filter === 'OPEN' ? 'No open reports.' : 'No reports found.'}
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((report) => {
            const busy = busyId === report.id;
            return (
              <div
                key={report.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                      {report.reason}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {report.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {formatRelativeTime(report.createdAt)}
                  </span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reported by{' '}
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {report.reporterName}
                  </span>
                  {report.reporterUsername ? ` (@${report.reporterUsername})` : ''}
                </p>

                {report.details && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 rounded-xl px-3 py-2">
                    {report.details}
                  </p>
                )}

                <p className="text-sm text-slate-800 dark:text-slate-200 line-clamp-3">
                  {report.postContent || 'No text content'}
                </p>

                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/posts/${report.postPublicId || report.postId}`)
                    }
                    className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition select-none"
                  >
                    View post
                  </button>
                  {report.status !== 'REVIEWED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(report.id, 'REVIEWED')}
                      className="px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition select-none"
                    >
                      Mark reviewed
                    </button>
                  )}
                  {report.status !== 'DISMISSED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(report.id, 'DISMISSED')}
                      className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-50 transition select-none"
                    >
                      Dismiss
                    </button>
                  )}
                  {report.status !== 'OPEN' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(report.id, 'OPEN')}
                      className="px-3 py-1.5 rounded-full text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition select-none"
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
